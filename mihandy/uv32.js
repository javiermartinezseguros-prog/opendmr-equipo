/* Enlace con el Baofeng UV-32 (firmware propio WaveX en español), por el mismo cable de programación.
   Protocolo "enlace con el sitio" tal como lo documenta docs/HARDWARE.md del repo de WaveX: trama 5A A5,
   una letra de comando, una dirección de 3 bytes, un largo de 2 bytes, los datos, y CRC-16/XMODEM sobre
   comando...datos; dirección, largo y CRC viajan con el byte alto primero. Para abrirlo a mano en la radio:
   TOOLS > Website link (o en 8.4, TOOLS > Load channels). Puerto a 115200 8N1, como radio.js. */
(function (raiz) {
  'use strict';
  const LENTO = 115200, PAGINA = 256, SECTOR = 4096;
  const CHX_BASE = 0x1F0000, CABEZA = 16, REGISTRO = 28, CHX_MAX = 1000;

  function crc16xmodem(bytes) {
    let crc = 0;
    for (const b of bytes) {
      crc ^= b << 8;
      for (let i = 0; i < 8; i++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc;
  }

  function trama(cmd, direccion, datos) {
    datos = datos || new Uint8Array(0);
    const cuerpo = new Uint8Array(6 + datos.length);
    cuerpo.set([cmd.charCodeAt(0), (direccion >>> 16) & 255, (direccion >>> 8) & 255, direccion & 255,
      (datos.length >>> 8) & 255, datos.length & 255], 0);
    cuerpo.set(datos, 6);
    const crc = crc16xmodem(cuerpo);
    const out = new Uint8Array(2 + cuerpo.length + 2);
    out.set([0x5A, 0xA5], 0); out.set(cuerpo, 2);
    out[out.length - 2] = (crc >>> 8) & 255; out[out.length - 1] = crc & 255;
    return out;
  }

  async function abrirPuerto() {
    const puerto = await navigator.serial.requestPort();
    await puerto.open({ baudRate: LENTO });
    const lector = puerto.readable.getReader();
    let resto = new Uint8Array(0);
    return {
      puerto,
      async escribir(bytes) {
        const w = puerto.writable.getWriter();
        try { await w.write(Uint8Array.from(bytes)); } finally { w.releaseLock(); }
      },
      async leer(n, ms = 2500) {
        const reloj = setTimeout(() => lector.cancel().catch(() => {}), ms);
        try {
          while (resto.length < n) {
            const { value, done } = await lector.read();
            if (done) throw new Error('La radio no contesta: revisá el cable y que esté prendida, en Website link o en la pantalla de inicio.');
            const junto = new Uint8Array(resto.length + value.length);
            junto.set(resto); junto.set(value, resto.length); resto = junto;
          }
        } finally { clearTimeout(reloj); }
        const r = resto.slice(0, n); resto = resto.slice(n); return r;
      },
      async cerrar() { await lector.cancel().catch(() => {}); lector.releaseLock(); await puerto.close(); },
    };
  }

  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  const MOTIVOS = { 0x43: 'el CRC no coincide', 0x41: 'esa dirección no se puede tocar', 0x54: 'el chip no terminó a tiempo', 0x56: 'al releerlo salió distinto', 0x46: 'comando desconocido' };

  // Un tramo de 24 FF abre el enlace solo, en una radio prendida en la pantalla de inicio (8.5). No hace
  // daño mandarlo igual si ya está en TOOLS > Website link.
  async function abrirEnlace(canal) {
    await canal.escribir(new Uint8Array(32).fill(0xFF));
    await pausa(150);
  }

  async function orden(canal, cmd, direccion, datos) {
    await canal.escribir(trama(cmd, direccion, datos));
    const r = await canal.leer(1);
    if (r[0] === 0x15) {
      const m = await canal.leer(1);
      throw new Error('La radio contestó que no: ' + (MOTIVOS[m[0]] || ('código 0x' + m[0].toString(16))));
    }
    if (r[0] !== 0x06) throw new Error('La radio contestó algo inesperado (0x' + r[0].toString(16) + ').');
    return r;
  }

  async function hola(canal) {
    await canal.escribir(trama('H', 0));
    const r = await canal.leer(1);
    if (r[0] !== 0x06) throw new Error('No parece un UV-32 con WaveX (no contestó "H"), o no está en Website link.');
    const id = await canal.leer(3), estado = await canal.leer(1);
    return { chip: [...id].map((b) => b.toString(16).padStart(2, '0')).join(' '), estado: estado[0] };
  }

  const AVES = { 1: 'Hornero' };  // AUSTRAL_BIRD_ID de main.c
  const nombreFirmware = (i) => i.austral ? ['Austral', i.austral.ave, i.austral.version].filter(Boolean).join(' ') : `WaveX ${i.mayor}.${i.menor}`;

  async function version(canal) {
    await canal.escribir(trama('V', 0));
    const r = await canal.leer(1);
    if (r[0] !== 0x06) throw new Error('No contestó "V".');
    const b = await canal.leer(7);  // mayor, menor, qué puede, canales (16 bits) y 2 bytes de repuesto
    // b[5] y b[6] van en 0 en WaveX; Austral manda ahí el ave y su versión (mayor y menor, 4 bits cada uno)
    const austral = b[5] ? { ave: AVES[b[5]] || '', version: (b[6] >> 4) + '.' + (b[6] & 15) } : null;
    return { mayor: b[0], menor: b[1], puede: b[2], canales: b[3] | (b[4] << 8), austral };
  }

  async function leerBytes(canal, direccion, n) {
    const out = new Uint8Array(n);
    let hecho = 0;
    while (hecho < n) {
      const trozo = Math.min(256, n - hecho);
      await canal.escribir(trama('R', direccion + hecho, Uint8Array.of((trozo >>> 8) & 255, trozo & 255)));
      const r = await canal.leer(1);
      if (r[0] !== 0x06) { const m = await canal.leer(1); throw new Error('Error al leer: ' + (MOTIVOS[m[0]] || m[0])); }
      out.set(await canal.leer(trozo), hecho);
      await canal.leer(2);  // el CRC-16 de los datos: el cable no suele fallar, no lo verificamos
      hecho += trozo;
    }
    return out;
  }

  async function borrarSector(canal, direccion) { await orden(canal, 'E', direccion); }
  async function escribirPagina(canal, direccion, bytes) { await orden(canal, 'W', direccion, bytes); }

  // Un W no puede cruzar una página real de 256 bytes (lo exige el firmware): si direccion no empieza
  // justo en una, el primer trozo tiene que ser más chico para no pasarse a la que sigue.
  async function escribirBytes(canal, direccion, datos, avanzar = () => {}) {
    let hecho = 0;
    while (hecho < datos.length) {
      const trozo = Math.min(PAGINA - ((direccion + hecho) % PAGINA), datos.length - hecho);
      await escribirPagina(canal, direccion + hecho, datos.slice(hecho, hecho + trozo));
      hecho += trozo;
      avanzar(hecho / datos.length);
    }
  }

  async function terminar(canal, conCambios) {
    await canal.escribir(trama('Q', 0, conCambios ? Uint8Array.of(1) : undefined));
    await canal.leer(1).catch(() => {});  // si reinicia, puede no contestar: no es un error
  }

  // ---- lista de canales (0x1F0000, cabecera "CHXB" + hasta 1000 registros de 28 bytes: el mismo formato
  //      que src/chans.h del firmware). Mode/power (mp): bits 0-1 potencia (0 radio, 1 baja, 2 media, 3 alta),
  //      bits 2+ modo (0 auto, 1 FM, 2 FM angosta, 3 AM, 4 USB). dcs: el código DCS en decimal (no octal) si
  //      el canal usa DCS (bandera CH_DCS); si no, el "tone" es el índice (1-50) de la tabla de tonos CTCSS. */
  const CH_SKIP = 1, CH_NOTX = 2, CH_DCS = 4;
  const TONOS_CTCSS = [67.0, 69.3, 71.9, 74.4, 77.0, 79.7, 82.5, 85.4, 88.5, 91.5, 94.8, 97.4, 100.0, 103.5, 107.2,
    110.9, 114.8, 118.8, 123.0, 127.3, 131.8, 136.5, 141.3, 146.2, 151.4, 156.7, 159.8, 162.2, 165.5, 167.9, 171.3,
    173.8, 177.3, 179.9, 183.5, 186.2, 189.9, 192.8, 196.6, 199.5, 203.5, 206.5, 210.7, 218.1, 225.7, 229.1, 233.6,
    241.8, 250.3, 254.1];

  function decodificarCanal(b, o) {
    const dv = new DataView(b.buffer, b.byteOffset + o, REGISTRO);
    let nombre = '';
    for (let i = 0; i < 12; i++) { const c = dv.getUint8(14 + i); if (!c) break; nombre += String.fromCharCode(c); }
    return {
      f: dv.getUint32(0, true), shift: dv.getInt32(4, true), num: dv.getUint16(8, true), dcs: dv.getUint16(10, true),
      tone: dv.getUint8(12), flags: dv.getUint8(13), nombre, zona: dv.getUint8(26), mp: dv.getUint8(27),
    };
  }
  function codificarCanal(c) {
    const b = new Uint8Array(REGISTRO), dv = new DataView(b.buffer);
    dv.setUint32(0, c.f >>> 0, true); dv.setInt32(4, c.shift | 0, true);
    dv.setUint16(8, c.num & 0xFFFF, true); dv.setUint16(10, c.dcs & 0xFFFF, true);
    dv.setUint8(12, c.tone & 0xFF); dv.setUint8(13, c.flags & 0xFF);
    for (let i = 0; i < 12; i++) b[14 + i] = i < c.nombre.length ? c.nombre.charCodeAt(i) & 0xFF : 0;
    dv.setUint8(26, c.zona & 0xFF); dv.setUint8(27, c.mp & 0xFF);
    return b;
  }

  async function leerCanales(canal, avanzar = () => {}) {
    const cab = await leerBytes(canal, CHX_BASE, CABEZA);
    const esCHXB = cab[0] === 0x43 && cab[1] === 0x48 && cab[2] === 0x58 && cab[3] === 0x42;
    const n = new DataView(cab.buffer).getUint32(4, true);
    if (!esCHXB || n === 0 || n > CHX_MAX) return [];  // sin lista propia: la radio usa la de fábrica
    const bloque = await leerBytes(canal, CHX_BASE + CABEZA, n * REGISTRO);
    const out = [];
    for (let i = 0; i < n; i++) { out.push(decodificarCanal(bloque, i * REGISTRO)); avanzar((i + 1) / n); }
    return out;
  }

  async function escribirCanales(canal, lista, avanzar = () => {}) {
    if (lista.length > CHX_MAX) throw new Error('Hasta ' + CHX_MAX + ' canales.');
    const total = CABEZA + lista.length * REGISTRO;
    const cuerpo = new Uint8Array(total - CABEZA);
    for (let i = 0; i < lista.length; i++) cuerpo.set(codificarCanal(lista[i]), i * REGISTRO);
    for (let s = CHX_BASE; s < CHX_BASE + total; s += SECTOR) await borrarSector(canal, s);
    if (cuerpo.length) await escribirBytes(canal, CHX_BASE + CABEZA, cuerpo, avanzar);
    // la cabecera se escribe AL FINAL: si el cable se corta antes, no queda una lista a medio escribir
    const cab = new Uint8Array(CABEZA);
    cab.set([0x43, 0x48, 0x58, 0x42], 0);
    new DataView(cab.buffer).setUint32(4, lista.length, true);
    await escribirPagina(canal, CHX_BASE, cab);
  }

  // ---- nombres de zona (0x1F8000, "WXZN" + 15 nombres de 12 bytes: docs/HARDWARE.md). El byte "zona" de
  //      cada canal (arriba) es el número de una de estas 15 zonas (1 a 15; 0 = sin zona).
  const ZN_BASE = 0x1F8000, ZN_CABEZA = 4, ZN_MAX = 15, ZN_NOMBRE = 12;

  async function leerZonas(canal) {
    const cab = await leerBytes(canal, ZN_BASE, ZN_CABEZA);
    const esWXZN = cab[0] === 0x57 && cab[1] === 0x58 && cab[2] === 0x5A && cab[3] === 0x4E;
    if (!esWXZN) return [];
    const bloque = await leerBytes(canal, ZN_BASE + ZN_CABEZA, ZN_MAX * ZN_NOMBRE);
    const out = [];
    for (let i = 0; i < ZN_MAX; i++) {
      let n = '';
      for (let j = 0; j < ZN_NOMBRE; j++) { const c = bloque[i * ZN_NOMBRE + j]; if (!c) break; n += String.fromCharCode(c); }
      out.push(n);
    }
    return out;
  }

  async function escribirZonas(canal, nombres) {
    if (nombres.length > ZN_MAX) throw new Error('Hasta ' + ZN_MAX + ' zonas.');
    const cuerpo = new Uint8Array(ZN_MAX * ZN_NOMBRE);
    for (let i = 0; i < nombres.length; i++) {
      const n = String(nombres[i] || '').slice(0, ZN_NOMBRE);
      for (let j = 0; j < n.length; j++) cuerpo[i * ZN_NOMBRE + j] = n.charCodeAt(j) & 0xFF;
    }
    for (let s = ZN_BASE; s < ZN_BASE + ZN_CABEZA + cuerpo.length; s += SECTOR) await borrarSector(canal, s);
    await escribirBytes(canal, ZN_BASE + ZN_CABEZA, cuerpo);
    // la cabecera se escribe al final, como en escribirCanales
    const cab = new Uint8Array(ZN_CABEZA);
    cab.set([0x57, 0x58, 0x5A, 0x4E], 0);
    await escribirPagina(canal, ZN_BASE, cab);
  }

  // ---- contactos DTMF (0x1C8000, "DTCB" + hasta 32 registros de 14 bytes: 1 de ID MDC (0-99) + 13 de
  //      nombre). El firmware guarda ahí la última posición que oyó de cada uno (RAM, se pierde al apagar;
  //      se ve en la app Waypoints de la radio) y busca el nombre acá por el ID cuando la muestra.
  const DTC_BASE = 0x1C8000, DTC_CABEZA = 8, DTC_MAX = 32, DTC_REGISTRO = 14;

  async function leerContactosDtmf(canal) {
    const cab = await leerBytes(canal, DTC_BASE, DTC_CABEZA);
    const esDTCB = cab[0] === 0x44 && cab[1] === 0x54 && cab[2] === 0x43 && cab[3] === 0x42;
    const n = new DataView(cab.buffer).getUint32(4, true);
    if (!esDTCB || n === 0 || n > DTC_MAX) return [];
    const bloque = await leerBytes(canal, DTC_BASE + DTC_CABEZA, n * DTC_REGISTRO);
    const out = [];
    for (let i = 0; i < n; i++) {
      const o = i * DTC_REGISTRO, id = bloque[o];
      let nombre = '';
      for (let j = 0; j < 13; j++) { const c = bloque[o + 1 + j]; if (!c) break; nombre += String.fromCharCode(c); }
      out.push({ id, nombre });
    }
    return out;
  }

  async function escribirContactosDtmf(canal, lista) {
    if (lista.length > DTC_MAX) throw new Error('Hasta ' + DTC_MAX + ' contactos.');
    const cuerpo = new Uint8Array(lista.length * DTC_REGISTRO);
    for (let i = 0; i < lista.length; i++) {
      const o = i * DTC_REGISTRO;
      cuerpo[o] = lista[i].id & 0xFF;
      const n = String(lista[i].nombre || '').slice(0, 13);
      for (let j = 0; j < n.length; j++) cuerpo[o + 1 + j] = n.charCodeAt(j) & 0xFF;
    }
    await borrarSector(canal, DTC_BASE);
    if (cuerpo.length) await escribirBytes(canal, DTC_BASE + DTC_CABEZA, cuerpo);
    const cab = new Uint8Array(DTC_CABEZA);
    cab.set([0x44, 0x54, 0x43, 0x42], 0);
    new DataView(cab.buffer).setUint32(4, lista.length, true);
    await escribirPagina(canal, DTC_BASE, cab);
  }

  // ---- repetidoras (0x1B0000, "RPXB" + hasta 4000 registros de 24 bytes, ordenados por frecuencia: el
  //      mismo formato que el Rptr de src/main.c. tone: índice de tono CTCSS (1-50, tabla de arriba),
  //      0 sin tono (no hay DCS para repetidoras). flags: todavía sin uso en el firmware, siempre 0.
  const RPX_BASE = 0x1B0000, RPX_CABEZA = 16, RPX_REGISTRO = 24, RPX_MAX = 4000;

  function decodificarRepetidora(b, o) {
    const dv = new DataView(b.buffer, b.byteOffset + o, RPX_REGISTRO);
    let nombre = '';
    for (let i = 0; i < 6; i++) { const c = dv.getUint8(18 + i); if (!c) break; nombre += String.fromCharCode(c); }
    return { f: dv.getUint32(0, true), shift: dv.getInt32(4, true), lat: dv.getInt32(8, true), lon: dv.getInt32(12, true),
      tone: dv.getUint8(16), flags: dv.getUint8(17), nombre };
  }
  function codificarRepetidora(r) {
    const b = new Uint8Array(RPX_REGISTRO), dv = new DataView(b.buffer);
    dv.setUint32(0, r.f >>> 0, true); dv.setInt32(4, r.shift | 0, true);
    dv.setInt32(8, r.lat | 0, true); dv.setInt32(12, r.lon | 0, true);
    dv.setUint8(16, r.tone & 0xFF); dv.setUint8(17, r.flags & 0xFF);
    for (let i = 0; i < 6; i++) b[18 + i] = i < r.nombre.length ? r.nombre.charCodeAt(i) & 0xFF : 0;
    return b;
  }

  async function leerRepetidoras(canal, avanzar = () => {}) {
    const cab = await leerBytes(canal, RPX_BASE, RPX_CABEZA);
    const esRPXB = cab[0] === 0x52 && cab[1] === 0x50 && cab[2] === 0x58 && cab[3] === 0x42;
    const n = new DataView(cab.buffer).getUint32(4, true);
    if (!esRPXB || n === 0 || n > RPX_MAX) return [];
    const bloque = await leerBytes(canal, RPX_BASE + RPX_CABEZA, n * RPX_REGISTRO);
    const out = [];
    for (let i = 0; i < n; i++) { out.push(decodificarRepetidora(bloque, i * RPX_REGISTRO)); avanzar((i + 1) / n); }
    return out;
  }

  // Se graban ordenadas por frecuencia: la radio las busca con una búsqueda binaria que lo supone.
  async function escribirRepetidoras(canal, lista, avanzar = () => {}) {
    if (lista.length > RPX_MAX) throw new Error('Hasta ' + RPX_MAX + ' repetidoras.');
    const ordenada = lista.slice().sort((a, b) => a.f - b.f);
    const total = RPX_CABEZA + ordenada.length * RPX_REGISTRO;
    const cuerpo = new Uint8Array(total - RPX_CABEZA);
    for (let i = 0; i < ordenada.length; i++) cuerpo.set(codificarRepetidora(ordenada[i]), i * RPX_REGISTRO);
    for (let s = RPX_BASE; s < RPX_BASE + total; s += SECTOR) await borrarSector(canal, s);
    if (cuerpo.length) await escribirBytes(canal, RPX_BASE + RPX_CABEZA, cuerpo, avanzar);
    // la cabecera se escribe al final, como en escribirCanales
    const cab = new Uint8Array(RPX_CABEZA);
    cab.set([0x52, 0x50, 0x58, 0x42], 0);
    new DataView(cab.buffer).setUint32(4, ordenada.length, true);
    await escribirPagina(canal, RPX_BASE, cab);
  }

  // ---- satélites y pasadas (0x1A8000, "SAXB": cabecera de 16 (con 4 de repuesto), hasta 16 satélites de
  //      24 bytes desde el byte 16, hasta 890 pasadas de 36 bytes desde el byte 400: el mismo formato que
  //      el Sat y el Pass de src/main.c. El firmware no calcula nada: cada pasada ya trae 9 muestras
  //      parejas en el tiempo (acimut a la mitad, elevación, velocidad radial en 60 m/s) y el handy
  //      interpola entre ellas mientras la sigue.
  const SAX_BASE = 0x1A8000, SAX_CABEZA = 16, SAX_SAT_REGISTRO = 24, SAX_SAT_MAX = 16,
    SAX_PASADA_BASE = 400, SAX_PASADA_REGISTRO = 36, SAX_PASADA_MAX = 890;

  function decodificarSat(b, o) {
    const dv = new DataView(b.buffer, b.byteOffset + o, SAX_SAT_REGISTRO);
    let nombre = '';
    for (let i = 0; i < 8; i++) { const c = dv.getUint8(i); if (!c) break; nombre += String.fromCharCode(c); }
    return { nombre, bajada: dv.getUint32(8, true), subida: dv.getUint32(12, true), tono: dv.getUint8(16) };
  }
  function codificarSat(s) {
    const b = new Uint8Array(SAX_SAT_REGISTRO), dv = new DataView(b.buffer);
    for (let i = 0; i < 8; i++) b[i] = i < s.nombre.length ? s.nombre.charCodeAt(i) & 0xFF : 0;
    dv.setUint32(8, s.bajada >>> 0, true); dv.setUint32(12, s.subida >>> 0, true); dv.setUint8(16, s.tono & 0xFF);
    return b;
  }
  function decodificarPasada(b, o) {
    const dv = new DataView(b.buffer, b.byteOffset + o, SAX_PASADA_REGISTRO);
    const az = [], el = [], rr = [];
    for (let i = 0; i < 9; i++) az.push(dv.getUint8(8 + i));
    for (let i = 0; i < 9; i++) el.push(dv.getUint8(17 + i));
    for (let i = 0; i < 9; i++) rr.push(dv.getInt8(26 + i));
    return { t: dv.getUint32(0, true), dur: dv.getUint16(4, true), sat: dv.getUint8(6), maxel: dv.getUint8(7), az, el, rr };
  }
  function codificarPasada(p) {
    const b = new Uint8Array(SAX_PASADA_REGISTRO), dv = new DataView(b.buffer);
    dv.setUint32(0, p.t >>> 0, true); dv.setUint16(4, p.dur & 0xFFFF, true);
    dv.setUint8(6, p.sat & 0xFF); dv.setUint8(7, p.maxel & 0xFF);
    for (let i = 0; i < 9; i++) b[8 + i] = p.az[i] & 0xFF;
    for (let i = 0; i < 9; i++) b[17 + i] = p.el[i] & 0xFF;
    for (let i = 0; i < 9; i++) dv.setInt8(26 + i, p.rr[i] | 0);
    return b;
  }

  async function leerSatelites(canal) {
    const cab = await leerBytes(canal, SAX_BASE, SAX_CABEZA);
    const esSAXB = cab[0] === 0x53 && cab[1] === 0x41 && cab[2] === 0x58 && cab[3] === 0x42;
    const dv = new DataView(cab.buffer);
    const hecho = dv.getUint32(4, true), npasadas = dv.getUint16(8, true), nsats = dv.getUint16(10, true);
    if (!esSAXB || nsats === 0 || nsats > SAX_SAT_MAX || npasadas > SAX_PASADA_MAX) return { hecho: 0, satelites: [], pasadas: [] };
    const bs = await leerBytes(canal, SAX_BASE + SAX_CABEZA, nsats * SAX_SAT_REGISTRO);
    const satelites = []; for (let i = 0; i < nsats; i++) satelites.push(decodificarSat(bs, i * SAX_SAT_REGISTRO));
    const bp = npasadas ? await leerBytes(canal, SAX_BASE + SAX_PASADA_BASE, npasadas * SAX_PASADA_REGISTRO) : new Uint8Array(0);
    const pasadas = []; for (let i = 0; i < npasadas; i++) pasadas.push(decodificarPasada(bp, i * SAX_PASADA_REGISTRO));
    return { hecho, satelites, pasadas };
  }

  // satélites y pasadas se escriben juntos: una pasada señala a un satélite por su posición (0 a 15) en
  // la lista, así que no tiene sentido escribir una sin la otra.
  async function escribirSatelites(canal, satelites, pasadas, avanzar = () => {}) {
    if (satelites.length > SAX_SAT_MAX) throw new Error('Hasta ' + SAX_SAT_MAX + ' satélites.');
    if (pasadas.length > SAX_PASADA_MAX) throw new Error('Hasta ' + SAX_PASADA_MAX + ' pasadas.');
    const total = SAX_PASADA_BASE + pasadas.length * SAX_PASADA_REGISTRO;
    for (let s = SAX_BASE; s < SAX_BASE + total; s += SECTOR) await borrarSector(canal, s);
    if (satelites.length) {
      const cuerpo = new Uint8Array(satelites.length * SAX_SAT_REGISTRO);
      satelites.forEach((s, i) => cuerpo.set(codificarSat(s), i * SAX_SAT_REGISTRO));
      await escribirBytes(canal, SAX_BASE + SAX_CABEZA, cuerpo);
    }
    if (pasadas.length) {
      const cuerpo = new Uint8Array(pasadas.length * SAX_PASADA_REGISTRO);
      pasadas.forEach((p, i) => cuerpo.set(codificarPasada(p), i * SAX_PASADA_REGISTRO));
      await escribirBytes(canal, SAX_BASE + SAX_PASADA_BASE, cuerpo, avanzar);
    }
    // la cabecera se escribe al final, como en los demás bloques
    const cab = new Uint8Array(SAX_CABEZA), dv = new DataView(cab.buffer);
    cab.set([0x53, 0x41, 0x58, 0x42], 0);
    dv.setUint32(4, Math.floor(Date.now() / 1000), true);
    dv.setUint16(8, pasadas.length, true); dv.setUint16(10, satelites.length, true);
    await escribirPagina(canal, SAX_BASE, cab);
  }

  // ---- ajustes (página interna del micro, OF_PAGE 0x0801F400 del firmware = dirección de cable 0x81F400,
  //      1 KB = 512 palabras de 16 bits): lo que la radio guarda sola cuando cambiás algo en Ajustes o en
  //      Mi ubicación. 0xFFFF en una palabra quiere decir que nunca se escribió: se deja en "de fábrica"
  //      (null acá). El cable escribe de a una palabra (como hace el firmware mismo, con of_put): un W a
  //      esta dirección puntual, nunca una página entera, para no arriesgar nada más de esa página.
  const OF_BASE = 0x81F400, OF_PALABRAS = 512, OF_MAGIC = 0x4F46;
  const AJ_CHIP = 226, AJ_MDC = 224, AJ_MIC = 228, AJ_SND = 230, AJ_BRI = 231, AJ_LAT_HI = 232, AJ_LAT_LO = 233,
    AJ_LON_HI = 234, AJ_LON_LO = 235, AJ_LOCK = 236, AJ_DCSI = 239, AJ_BEEP = 238, AJ_UNIT = 241, AJ_DTRX = 242,
    AJ_ZT = 243, AJ_BIG = 244, AJ_DP = 246, AJ_FM = 247, AJ_APF_HI = 248, AJ_APF_LO = 249,
    AJ_PP = 250, AJ_BT = 251, AJ_TXW = 252;

  async function leerAjustes(canal) {
    const bytes = await leerBytes(canal, OF_BASE, OF_PALABRAS * 2);
    const w = new Uint16Array(OF_PALABRAS);
    for (let i = 0; i < OF_PALABRAS; i++) w[i] = bytes[i * 2] | (bytes[i * 2 + 1] << 8);
    if (w[511] !== OF_MAGIC) w.fill(0xFFFF);  // la radio nunca escribió nada propio acá: todo de fábrica
    return w;
  }

  async function escribirPalabraAjuste(canal, i, v) {
    await orden(canal, 'W', OF_BASE + i * 2, Uint8Array.of(v & 255, (v >>> 8) & 255));
  }

  // De las 512 palabras, estas son las que decodificamos (el resto son del firmware, no de Ajustes).
  function ajCampos(w) {
    const blanco = (i) => w[i] === 0xFFFF;
    let lat = null, lon = null;
    if (!blanco(AJ_LAT_HI) && !blanco(AJ_LAT_LO) && !blanco(AJ_LON_HI) && !blanco(AJ_LON_LO)) {
      lat = (w[AJ_LAT_HI] * 65536 + w[AJ_LAT_LO] - 54000000) / 600000;
      lon = (w[AJ_LON_HI] * 65536 + w[AJ_LON_LO] - 108000000) / 600000;
    }
    return {
      brillo: !blanco(AJ_BRI) && w[AJ_BRI] >= 5 && w[AJ_BRI] <= 100 ? w[AJ_BRI] : null,
      lat, lon,
      tecladoBloqueado: blanco(AJ_LOCK) ? null : w[AJ_LOCK] === 1,
      chip4819: !blanco(AJ_CHIP) && w[AJ_CHIP] === 1,
      micNivel: !blanco(AJ_MIC) && w[AJ_MIC] >= 1 && w[AJ_MIC] <= 6 ? w[AJ_MIC] : null,
      sonido: !blanco(AJ_SND) && (w[AJ_SND] === 1 || w[AJ_SND] === 2) ? w[AJ_SND] : null,
      beep: !blanco(AJ_BEEP) && w[AJ_BEEP] >= 1 && w[AJ_BEEP] <= 4 ? w[AJ_BEEP] - 1 : null,
      dcsInvertido: !blanco(AJ_DCSI) && w[AJ_DCSI] === 2,
      metrico: !blanco(AJ_UNIT) && w[AJ_UNIT] === 2,
      dtmfRxApagado: !blanco(AJ_DTRX) && w[AJ_DTRX] === 2,
      zonasOcultas: blanco(AJ_ZT) ? 0 : (w[AJ_ZT] & 0xFFFE),
      nombreGrande: !blanco(AJ_BIG) && w[AJ_BIG] === 2,
      gpsPorDtmf: !blanco(AJ_DP) && w[AJ_DP] <= 7 ? w[AJ_DP] : 0,
      posicionPor: !blanco(AJ_PP) && w[AJ_PP] <= 2 ? w[AJ_PP] : 1,  // sin elegir: DTMF, como el handy
      bluetooth: w[AJ_BT] === 1 ? true : w[AJ_BT] === 2 ? false : null,  // null: firmware sin esta función
      txAncho: w[AJ_TXW] === 2 ? true : w[AJ_TXW] === 1 ? false : null,  // null: firmware sin esta función
      mdcId: blanco(AJ_MDC) ? 0x1234 : w[AJ_MDC],
      fmApagada: !blanco(AJ_FM) && w[AJ_FM] === 2,
      aprsFrecuenciaPropia: !blanco(AJ_APF_HI) && !blanco(AJ_APF_LO)
        ? (w[AJ_APF_HI] * 65536 + w[AJ_APF_LO]) / 100000 : null,
    };
  }

  const UV32 = {
    abrirPuerto, abrirEnlace, hola, version, nombreFirmware, leerCanales, escribirCanales, leerZonas, escribirZonas, terminar,
    leerAjustes, escribirPalabraAjuste, ajCampos, leerContactosDtmf, escribirContactosDtmf,
    leerRepetidoras, escribirRepetidoras, leerSatelites, escribirSatelites,
    AJ_CHIP, AJ_MDC, AJ_MIC, AJ_SND, AJ_BRI, AJ_LAT_HI, AJ_LAT_LO, AJ_LON_HI, AJ_LON_LO, AJ_LOCK, AJ_DCSI,
    AJ_BEEP, AJ_UNIT, AJ_DTRX, AJ_ZT, AJ_BIG, AJ_DP, AJ_FM, AJ_APF_HI, AJ_APF_LO, AJ_PP, AJ_BT, AJ_TXW,
    CH_SKIP, CH_NOTX, CH_DCS, TONOS_CTCSS, CHX_MAX, ZN_MAX, DTC_MAX, RPX_MAX, SAX_SAT_MAX, SAX_PASADA_MAX,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = UV32; else raiz.UV32 = UV32;
})(typeof window !== 'undefined' ? window : globalThis);
