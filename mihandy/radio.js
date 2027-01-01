/* Lectura y escritura del codeplug por el cable (Web Serial).
   leer(): solo pedidos 'R'.   escribir(): solo los bytes que se editaron, con copia previa y verificación. */
(function (raiz) {
  'use strict';
  const REGIONES = [[0x0000, 0xB000], [0x20000, 0x30000], [0x30000, 0x39000], [0x9B000, 0xAF000]];
  const BLOQUE = 1024, TAM = 0xAF000, CAB = 'OPENDMR-CPS 1\n';
  // La propia radio protege estos bloques (cable_link.c handle_write(), CPS_WRITE_SECTOR): al grabar un sector que
  // los toca, los vuelve a poner como estaban en el flash antes de escribir, bytes que el CPS haya mandado o no.
  // Nunca se pueden cambiar por el cable: solo desde el menú de la radio. Evita intentarlo (y el backup/reintento
  // en vano): se sacan de lo que se manda a grabar, y se avisa qué quedó afuera.
  const PROTEGIDO = [
    [0x6100, 0x6118, 'el PIN de bloqueo'],
    [0x6140, 0x6150, 'Gateway de APRS, modo de envío, tema y otras opciones (Opciones de la radio)'],
    [0x6150, 0x6160, 'la calibración de frecuencia de esta radio'],
    [0x6160, 0x7000, 'las rutas de APRS por canal y el menú de satélites'],
  ];
  const TOTAL = REGIONES.reduce((s, [a, b]) => s + b - a, 0);
  const pedido = (dir, largo) => Uint8Array.of(0x52, 1, (dir >>> 24) & 255, (dir >>> 16) & 255, (dir >>> 8) & 255, dir & 255, (largo >> 8) & 255, largo & 255);
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

  // canal: { escribir(bytes), leer(n) -> Uint8Array de n bytes, o error }.  Devuelve los bytes de un .opendmr
  async function leer(canal, avance = () => {}, seguir = () => true) {
    const s = new Uint8Array(CAB.length + TAM).fill(0xFF);
    for (let i = 0; i < CAB.length; i++) s[i] = CAB.charCodeAt(i);
    let hecho = 0;
    for (const [ini, fin] of REGIONES) {
      for (let d = ini; d < fin; d += BLOQUE) {
        if (!seguir()) throw new Error('Lectura detenida.');
        const n = Math.min(BLOQUE, fin - d);
        await canal.escribir(pedido(d, n));
        const cab = await canal.leer(3);
        if (cab[0] !== 0x52 || ((cab[1] << 8) | cab[2]) !== n) throw new Error('La radio contestó algo inesperado.');
        s.set(await canal.leer(n), CAB.length + d);
        hecho += n;
        avance(hecho / TOTAL);
      }
    }
    return s;
  }

  async function esperar(canal, bytes) {  // la radio repite los dos primeros bytes si aceptó
    await canal.escribir(Uint8Array.from(bytes));
    const r = await canal.leer(2);
    if (r[0] !== bytes[0] || r[1] !== bytes[1]) throw new Error('La radio rechazó la escritura.');
  }

  // la radio tiene ajustes que solo pasan al flash cuando se lo pide (si no, una lectura puede verlos
  // viejos todavía). Pedirlo antes de CUALQUIER lectura que se vaya a usar como base de una escritura.
  async function guardarAjustes(canal) {
    await canal.escribir(Uint8Array.of(0x43, 6, 2));
    await canal.leer(1);
  }

  // original: el archivo tal como se leyó; nuevo: el editado. Devuelve { escritos, omitidos }: omitidos, los
  // nombres (sin repetir) de lo que no se pudo mandar porque la radio lo protege (ver PROTEGIDO).
  async function escribir(canal, original, nuevo, respaldo, avance = () => {}) {
    const C = CAB.length, todos = [], omitidos = new Set();
    for (let d = 0; d < TAM; d++) if (original[C + d] !== nuevo[C + d]) todos.push(d);
    const proteccion = (d) => PROTEGIDO.find(([a, b]) => d >= a && d < b);
    const cambios = todos.filter((d) => {
      const p = proteccion(d);
      if (p) omitidos.add(p[2]);
      return !p;
    });
    if (!cambios.length) return { escritos: 0, omitidos: [...omitidos], real: original };
    if (!cambios.every((d) => REGIONES.some(([a, b]) => d >= a && d < b))) throw new Error('Hay cambios fuera de la zona que se puede escribir.');
    await guardarAjustes(canal);  // que la radio guarde sus ajustes antes de leerla
    const actual = await leer(canal, (f) => avance(f * 0.7));
    if (cambios.some((d) => actual[C + d] !== original[C + d])) throw new Error('La radio cambió desde que la leíste. Volvé a leerla y repetí el cambio. No se escribió nada.');
    respaldo(actual);

    const tramos = [];  // [inicio, largo], sin cruzar sectores
    for (const d of cambios) {
      const u = tramos[tramos.length - 1];
      if (u && d === u[0] + u[1] && u[1] < 512 && d % 4096) u[1]++; else tramos.push([d, 1]);
    }
    const sectores = [...new Set(cambios.map((d) => d >> 12))];
    let hecho = 0;
    for (const s of sectores) {
      await esperar(canal, [0x58, 1, (s >> 16) & 255, (s >> 8) & 255, s & 255]);
      for (const [d, n] of tramos.filter((t) => t[0] >> 12 === s)) {
        await esperar(canal, [0x58, 2, (d >>> 24) & 255, (d >>> 16) & 255, (d >>> 8) & 255, d & 255, n >> 8, n & 255, ...nuevo.subarray(C + d, C + d + n)]);
      }
      await esperar(canal, [0x58, 3]);
      await pausa(120);  // grabar un sector en el flash le lleva un rato; el aviso puede llegar antes de que termine
      avance(0.7 + (0.2 * ++hecho) / sectores.length);
    }
    const hex = (a) => (a ? [...a].map((x) => x.toString(16).padStart(2, '0')).join(' ') : '(no contestó)');
    for (const [d, n] of tramos) {
      let leido = null, ultimo = null;
      for (let intento = 0; intento < 2 && !leido; intento++) {
        if (intento) await pausa(200);  // un solo reintento: si fue solo el flash terminando, ahora ya está
        await canal.escribir(pedido(d, n));
        const cab = await canal.leer(3);
        const l = cab[0] === 0x52 && ((cab[1] << 8) | cab[2]) === n ? await canal.leer(n) : null;
        ultimo = l;
        if (l && !l.some((x, i) => x !== nuevo[C + d + i])) leido = l;
      }
      if (!leido) throw new Error(`La verificación no coincide en 0x${d.toString(16)} (${n} byte(s)). Se esperaba: ${hex(nuevo.subarray(C + d, C + d + n))} — se leyó: ${hex(ultimo)}. No apagues la radio y guardá la copia que se descargó.`);
    }
    avance(1);
    await canal.escribir(Uint8Array.of(0x43, 6, 1));  // reinicia para tomar los cambios
    await canal.leer(1).catch(() => {});
    const real = original.slice();  // lo que de verdad quedó en la radio: nuevo, menos lo protegido (sigue como original)
    for (const d of cambios) real[C + d] = nuevo[C + d];
    return { escritos: cambios.length, omitidos: [...omitidos], real };
  }

  // Registros de fallas del firmware (debug_log.h): 80 sectores; cada uno "ODLG", número, tipo. Solo pedidos 'R', área 11
  const REG_BASE = 0x68C000, REG_SECTORES = 80;
  async function registros(canal, avance = () => {}) {
    const leerArea = async (dir, n) => {
      const p = pedido(dir, n); p[1] = 11;
      await canal.escribir(p);
      const cab = await canal.leer(1);
      if (cab[0] !== 0x52) throw new Error('Esta radio no entrega registros.');
      const l = await canal.leer(2);
      if (((l[0] << 8) | l[1]) !== n) throw new Error('Respuesta inesperada de la radio.');
      return canal.leer(n);
    };
    const textos = [];
    for (let s = 0; s < REG_SECTORES; s++) {
      const c = await leerArea(REG_BASE + s * 4096, 16);
      if (String.fromCharCode(...c.subarray(0, 4)) === 'ODLG' && c[8] === 84) textos.push([(c[4] | (c[5] << 8) | (c[6] << 16) | (c[7] << 24)) >>> 0, s]);
      avance((0.5 * (s + 1)) / REG_SECTORES);
    }
    textos.sort((a, b) => a[0] - b[0]);
    let salida = '';
    for (let k = 0; k < textos.length; k++) {
      const partes = [];
      for (let at = 16; at < 4096; at += 1020) partes.push(...await leerArea(REG_BASE + textos[k][1] * 4096 + at, Math.min(1020, 4096 - at)));
      const fin = partes.indexOf(0xFF);
      salida += new TextDecoder().decode(Uint8Array.from(fin >= 0 ? partes.slice(0, fin) : partes));
      avance(0.5 + (0.5 * (k + 1)) / textos.length);
    }
    avance(1);
    return salida;
  }

  // ---- mapas: memoria aparte (0x800000 a 0xBF0000), se lee con 'R' área 10 y se graba por sectores "crudos" ----
  const MAPA = 0x800000, MAPA_FIN = 0xBF0000;
  async function leerArea(canal, area, dir, n) {
    const p = pedido(dir, n); p[1] = area;
    await canal.escribir(p);
    if ((await canal.leer(1))[0] !== 0x52) throw new Error('El firmware de este handy no tiene mapas.');
    const l = await canal.leer(2);
    if (((l[0] << 8) | l[1]) !== n) throw new Error('Respuesta inesperada de la radio.');
    return canal.leer(n);
  }
  async function leerTramo(canal, dir, n) {
    const r = new Uint8Array(n);
    for (let at = 0; at < n; at += 1024) r.set(await leerArea(canal, 10, dir + at, Math.min(1024, n - at)), at);
    return r;
  }
  async function leerMapas(canal, avance = () => {}) {
    const zonas = [];
    for (let dir = MAPA; dir < MAPA_FIN;) {
      const c = await leerArea(canal, 10, dir, 8);
      const largo = (c[4] | (c[5] << 8) | (c[6] << 16) | (c[7] << 24)) >>> 0;
      if (String.fromCharCode(...c.subarray(0, 4)) !== 'OMP1' || largo < 40 || largo > MAPA_FIN - dir) break;
      avance(zonas.length + 1);
      zonas.push(await leerTramo(canal, dir, largo));
      dir += Math.ceil(largo / 4096) * 4096;
    }
    return zonas;
  }
  // graba las zonas en lugar de las que haya; cada sector se relee y se compara
  async function escribirMapas(canal, zonas, avance = () => {}) {
    const usado = zonas.reduce((s, z) => s + Math.ceil(z.length / 4096) * 4096, 0);
    if (usado > MAPA_FIN - MAPA) throw new Error('No entran: quitá alguna zona.');
    const todo = new Uint8Array(Math.min(usado + 4096, MAPA_FIN - MAPA)).fill(0xFF);  // un sector en 0xFF marca el final
    let at = 0;
    for (const z of zonas) { todo.set(z, at); at += Math.ceil(z.length / 4096) * 4096; }
    for (let o = 0; o < todo.length; o += 4096) {
      const dir = MAPA + o, s = dir / 4096, datos = todo.subarray(o, o + 4096), marcado = s | 0x800000;
      await esperar(canal, [0x58, 1, (marcado >> 16) & 255, (marcado >> 8) & 255, marcado & 255]);
      for (let k = 0; k < 4096; k += 1024) {
        const d = dir + k;
        await esperar(canal, [0x58, 2, (d >>> 24) & 255, (d >>> 16) & 255, (d >>> 8) & 255, d & 255, 4, 0, ...datos.subarray(k, k + 1024)]);
      }
      await esperar(canal, [0x58, 3]);
      if ((await leerTramo(canal, dir, 4096)).some((x, i) => x !== datos[i])) throw new Error('La verificación del mapa no coincide. Volvé a grabar.');
      avance((o + 4096) / todo.length);
    }
    await canal.escribir(Uint8Array.of(0x43, 5));
    await canal.leer(1).catch(() => {});
  }

  // ---- lista de IDs DMR: sectores de la memoria de datos, grabados y releídos ----
  const BASE_NUEVA = 0x8FF000;  // último sector de la ventana (dmr_ids.c NEW_HEADER)
  async function crcSector(canal, dir) {  // 'D' 'K': el CRC-32 que la radio calcula de ese sector
    await canal.escribir(Uint8Array.of(0x44, 0x4B, (dir >>> 24) & 255, (dir >>> 16) & 255, (dir >>> 8) & 255, dir & 255));
    const r = await canal.leer(6);
    if (r[0] !== 0x44 || r[1] !== 0x4B) throw new Error('El firmware de este handy no permite comprobar la escritura.');
    return ((r[2] << 24) | (r[3] << 16) | (r[4] << 8) | r[5]) >>> 0;
  }
  async function ponerSector(canal, dir, datos, crc) {
    const s = dir / 4096;
    for (let intento = 0; ; intento++) {
      await esperar(canal, [0x58, 1, (s >> 16) & 255, (s >> 8) & 255, s & 255]);
      for (let k = 0; k < 4096; k += 1024) {
        const d = dir + k;
        await esperar(canal, [0x58, 2, (d >>> 24) & 255, (d >>> 16) & 255, (d >>> 8) & 255, d & 255, 4, 0, ...datos.subarray(k, k + 1024)]);
      }
      await esperar(canal, [0x58, 3]);
      if (await crcSector(canal, dir) === crc(datos)) return;
      if (intento >= 2) throw new Error('La verificación no coincide. Volvé a grabar.');
    }
  }
  // base mundial: la cabecera se borra primero y se graba al final; los sectores que ya están iguales se saltean
  async function escribirMundial(canal, base, crc, avance = () => {}) {
    const total = base.cuerpo.length / 4096, cambiados = [];
    for (let i = 0; i < total; i++) {
      if (await crcSector(canal, base.base + i * 4096) !== crc(base.cuerpo.subarray(i * 4096, (i + 1) * 4096))) cambiados.push(i);
      avance((0.05 * (i + 1)) / total);
    }
    if (cambiados.length || await crcSector(canal, BASE_NUEVA) !== crc(base.cabecera)) {
      await ponerSector(canal, BASE_NUEVA, new Uint8Array(4096).fill(0xFF), crc);
      for (let n = 0; n < cambiados.length; n++) {
        const i = cambiados[n];
        await ponerSector(canal, base.base + i * 4096, base.cuerpo.subarray(i * 4096, (i + 1) * 4096), crc);
        avance(0.05 + (0.95 * (n + 1)) / cambiados.length);
      }
      await ponerSector(canal, BASE_NUEVA, base.cabecera, crc);
    }
    await reiniciar(canal);
    return cambiados.length;
  }
  async function quitarMundial(canal, crc) {
    await ponerSector(canal, BASE_NUEVA, new Uint8Array(4096).fill(0xFF), crc);
    await reiniciar(canal);
  }
  async function reiniciar(canal) {
    await canal.escribir(Uint8Array.of(0x43, 6, 1));
    await canal.leer(1).catch(() => {});
  }

  async function hayBaseNueva(canal) {  // la base "ODID" (tools/ids/id_db.py) tiene prioridad sobre esta lista
    return String.fromCharCode(...await leerArea(canal, 1, BASE_NUEVA, 4)) === 'ODID';
  }
  async function escribirDatos(canal, dir, bytes, avance = () => {}) {
    for (let o = 0; o < bytes.length; o += 4096) {
      const s = (dir + o) / 4096, datos = new Uint8Array(4096).fill(0xFF);
      datos.set(bytes.subarray(o, o + 4096));
      await esperar(canal, [0x58, 1, (s >> 16) & 255, (s >> 8) & 255, s & 255]);
      for (let k = 0; k < 4096; k += 1024) {
        const d = dir + o + k;
        await esperar(canal, [0x58, 2, (d >>> 24) & 255, (d >>> 16) & 255, (d >>> 8) & 255, d & 255, 4, 0, ...datos.subarray(k, k + 1024)]);
      }
      await esperar(canal, [0x58, 3]);
      for (let k = 0; k < 4096; k += 1024) {
        if ((await leerArea(canal, 1, dir + o + k, 1024)).some((x, i) => x !== datos[k + i])) throw new Error('La verificación no coincide. Volvé a grabar.');
      }
      avance(Math.min(1, (o + 4096) / bytes.length));
    }
    await canal.escribir(Uint8Array.of(0x43, 5));
    await canal.leer(1).catch(() => {});
  }

  // ---- idiomas: 8 casilleros de 16 KB desde 0x280000 ----
  const IDIOMA = 0x280000, CASILLERO = 16384;
  const cadena = (b) => new TextDecoder().decode(b.subarray(0, b.indexOf(0) < 0 ? b.length : b.indexOf(0)));
  async function leerIdiomas(canal) {
    const r = [];
    for (let i = 0; i < 8; i++) {
      const h = await leerArea(canal, 10, IDIOMA + i * CASILLERO, 92);
      r.push(cadena(h.subarray(0, 8)).startsWith('DM32LANG') ? { casillero: i, codigo: cadena(h.subarray(16, 24)), nombre: cadena(h.subarray(24, 56)) } : null);
    }
    return r;
  }
  async function sectorCrudo(canal, dir, datos) {
    const marcado = (dir / 4096) | 0x800000;
    await esperar(canal, [0x58, 1, (marcado >> 16) & 255, (marcado >> 8) & 255, marcado & 255]);
    for (let k = 0; k < 4096; k += 1024) {
      const d = dir + k;
      await esperar(canal, [0x58, 2, (d >>> 24) & 255, (d >>> 16) & 255, (d >>> 8) & 255, d & 255, 4, 0, ...datos.subarray(k, k + 1024)]);
    }
    await esperar(canal, [0x58, 3]);
    if ((await leerTramo(canal, dir, 4096)).some((x, i) => x !== datos[i])) throw new Error('La verificación no coincide. Volvé a intentarlo.');
  }
  async function avisarIdiomas(canal) {
    for (const c of [8, 5]) { await canal.escribir(Uint8Array.of(0x43, c)); await canal.leer(1).catch(() => {}); }
  }
  // reemplaza el del mismo código o usa un casillero libre; el sector de la cabecera va último
  async function ponerIdioma(canal, archivo, codigo, avance = () => {}) {
    const hay = await leerIdiomas(canal);
    const mismo = hay.find((x) => x && x.codigo === codigo), libre = hay.findIndex((x) => !x);
    const n = mismo ? mismo.casillero : libre;
    if (n < 0) throw new Error('No quedan casilleros libres: quitá un idioma.');
    const sectores = Math.ceil(archivo.length / 4096), todo = new Uint8Array(sectores * 4096).fill(0xFF);
    todo.set(archivo);
    for (let k = 1; k <= sectores; k++) {
      const s = k % sectores;
      await sectorCrudo(canal, IDIOMA + n * CASILLERO + s * 4096, todo.subarray(s * 4096, (s + 1) * 4096));
      avance(k / sectores);
    }
    await avisarIdiomas(canal);
  }
  async function quitarIdioma(canal, casillero) {
    await sectorCrudo(canal, IDIOMA + casillero * CASILLERO, new Uint8Array(4096).fill(0xFF));
    await avisarIdiomas(canal);
  }

  async function abrirPuerto() {
    const puerto = await navigator.serial.requestPort();
    await puerto.open({ baudRate: 115200 });
    const lector = puerto.readable.getReader();
    let resto = new Uint8Array(0);
    return {
      async escribir(bytes) {
        const w = puerto.writable.getWriter();
        try { await w.write(bytes); } finally { w.releaseLock(); }
      },
      async leer(n) {
        const reloj = setTimeout(() => lector.cancel(), 3000);
        try {
          while (resto.length < n) {
            const { value, done } = await lector.read();
            if (done) throw new Error('La radio no contesta. Revisá que esté prendida y el cable bien puesto.');
            const junto = new Uint8Array(resto.length + value.length);
            junto.set(resto); junto.set(value, resto.length); resto = junto;
          }
        } finally { clearTimeout(reloj); }
        const r = resto.slice(0, n);
        resto = resto.slice(n);
        return r;
      },
      async cerrar() {
        await lector.cancel().catch(() => {});
        lector.releaseLock();
        await puerto.close();
      },
    };
  }

  const Radio = { leer, escribir, guardarAjustes, leerMapas, escribirMapas, leerIdiomas, ponerIdioma, quitarIdioma, hayBaseNueva, escribirDatos, escribirMundial, quitarMundial, registros, abrirPuerto, TOTAL };
  if (typeof module !== 'undefined') module.exports = Radio; else raiz.Radio = Radio;
})(this);
