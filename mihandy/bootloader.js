/* Verificación de compatibilidad del handy, por el cargador interno del HR_C7000 (al prenderlo), sin escribir
   nada. Puerto de "radio.js" (el del codeplug, cable del firmware andando) y este cargador son dos conversaciones
   distintas: esta habla directo con el chip, antes de que arranque cualquier firmware, como tools/backup/dm32_dump.py
   y tools/backup/verificar.py del repo del firmware (de ahí sale el "dumper", abajo en base64, sin tocar). */
(function (raiz) {
  'use strict';
  const BOOT_REQUEST = [0x02, 0x24, 0x00, 0x03];
  const BOOT_ANSWER = Uint8Array.of(0x02, 0x14, 0x00, 0x03);
  const ACK_OK = [0x02, 0x05, 0x00, 0x03];
  const LOAD_ADDRESS = 0x10000;
  const BLOQUE = 4096;
  const LENTO = 115200;
  const CHIPS = { datos: 0, programa: 1 };
  const PROGRAMA_OK = { 0x14: 1 << 20, 0x15: 2 << 20 };  // JEDEC 3er byte -> capacidad (25Q08 / 25Q16)
  const DATOS_OK = new Set([0x4018, 0x2018]);            // (id[1]<<8)|id[2] de la 25Q128 que espera el firmware

  // El "dumper" (tools/backup/dumper/dumper.bin, de dumper.c): se sube a la RAM del handy y hace de lector.
  const DUMPER_B64 = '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';
  function dumperBytes() {
    const bin = atob(DUMPER_B64), b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return b;
  }

  const TABLA_CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
    return t;
  })();
  function crc32(datos) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < datos.length; i++) c = TABLA_CRC[(c ^ datos[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  const terminaIgual = (bytes, patron) => bytes.length >= patron.length &&
    patron.every((v, i) => bytes[bytes.length - patron.length + i] === v);
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---- puerto: a diferencia de radio.js, acá el baudrate cambia (hay que cerrar y volver a abrir) ----
  function envolver(puerto) {
    const lector = puerto.readable.getReader();
    let resto = new Uint8Array(0);
    return {
      puerto,
      async escribir(bytes) {
        const w = puerto.writable.getWriter();
        try { await w.write(Uint8Array.from(bytes)); } finally { w.releaseLock(); }
      },
      // n bytes, hasta ms (por defecto 2000, como el "port.timeout=2" de Python); al agotarse, corta el puerto
      async leer(n, ms = 2000) {
        const reloj = setTimeout(() => lector.cancel().catch(() => {}), ms);
        try {
          while (resto.length < n) {
            const { value, done } = await lector.read();
            if (done) throw new Error('La radio no contesta: revisá el cable, o que el cargador siga esperando.');
            const junto = new Uint8Array(resto.length + value.length);
            junto.set(resto); junto.set(value, resto.length); resto = junto;
          }
        } finally { clearTimeout(reloj); }
        const r = resto.slice(0, n); resto = resto.slice(n); return r;
      },
      async reabrir(baudRate) {
        await lector.cancel().catch(() => {});
        try { lector.releaseLock(); } catch (e) { /* ya liberado */ }
        await puerto.close();
        await puerto.open({ baudRate });
        return envolver(puerto);
      },
      async cerrar() {
        await lector.cancel().catch(() => {});
        try { lector.releaseLock(); } catch (e) { /* ya liberado */ }
        await puerto.close().catch(() => {});
      },
    };
  }
  async function abrirPuerto() {
    const puerto = await navigator.serial.requestPort();
    await puerto.open({ baudRate: LENTO });
    return envolver(puerto);
  }

  // ---- protocolo del cargador (tools/backup/dm32_dump.py) ----
  async function esperarArranque(canal, avisar) {
    avisar('Apagá el handy y volvé a prenderlo (hasta 30 s), sin apretar ninguna tecla…');
    let visto = [];
    while (true) {
      const b = await canal.leer(1, 30000);  // igual que el port.timeout=30 de Python
      visto.push(b[0]); if (visto.length > 4) visto.shift();
      if (visto.length === 4 && visto.every((v, i) => v === BOOT_REQUEST[i])) break;
    }
    await canal.escribir(BOOT_ANSWER);
    await espera(50);
  }

  async function subirLector(canal, avisar) {
    const suma = (bytes) => bytes.reduce((s, b) => (s + b) & 0xFF, 0);
    let imagen = Array.from(dumperBytes());
    while (imagen.length % 256) imagen.push(0);
    for (let o = 0; o < imagen.length; o += 256) {
      const direccion = [(LOAD_ADDRESS + o) >>> 24 & 255, (LOAD_ADDRESS + o) >>> 16 & 255, (LOAD_ADDRESS + o) >>> 8 & 255, (LOAD_ADDRESS + o) & 255];
      const datos = [...direccion, 0, 0, 0, 0x40, ...imagen.slice(o, o + 256)];
      await canal.escribir([0x02, 0x18, suma(datos) & 0xFF, 0x03, ...datos]);
      const r = await canal.leer(4);
      if (!ACK_OK.every((v, i) => r[i] === v)) throw new Error('El cargador no aceptó un bloque del lector (bloque ' + (o / 256) + ').');
      avisar(0.9 * (o + 256) / imagen.length);
    }
    const entrada = [LOAD_ADDRESS >>> 24 & 255, LOAD_ADDRESS >>> 16 & 255, LOAD_ADDRESS >>> 8 & 255, LOAD_ADDRESS & 255];
    await canal.escribir([0x02, 0x1B, suma(entrada) & 0xFF, 0x03, ...entrada]);
    const r = await canal.leer(4);
    if (!ACK_OK.every((v, i) => r[i] === v)) throw new Error('El cargador no arrancó el lector.');
    avisar(1);
  }

  async function hola(canal) {
    let r;
    try { r = await canal.leer(6); } catch (e) { return null; }
    if (r.length !== 6 || String.fromCharCode(...r.subarray(0, 4)) !== 'DMP1') return null;
    return (r[4] << 8) | r[5];
  }

  // Sube a 250000 baudios si se puede (como dm32_dump.py speed_up); si no, sigue a 115200. Devuelve el canal a usar.
  async function acelerar(canal, divisor, deseado = 250000) {
    const nuevo = Math.round(divisor * LENTO / deseado);
    const real = (divisor * LENTO) / nuevo;
    if (nuevo < 1 || Math.abs(real - deseado) / deseado > 0.03) return canal;  // se queda lento
    await canal.escribir([0x53, (nuevo >> 8) & 255, nuevo & 255]);  // 'S' + 2 bytes
    const rs = await canal.leer(1);
    if (rs[0] !== 0x53) throw new Error('El cargador no contestó al cambio de velocidad.');
    const rapido = await canal.reabrir(deseado);
    await espera(50);
    await rapido.escribir([0x48]);  // 'H'
    if ((await hola(rapido)) !== null) {
      await rapido.escribir([0x59]);  // 'Y'
      const ry = await rapido.leer(1).catch(() => null);
      if (ry && ry[0] === 0x59) return rapido;
    }
    await rapido.cerrar();
    return canal.reabrir(LENTO);  // vuelve a 115200 (igual que dm32_dump.py si falla)
  }

  async function idJedec(canal, chip) {
    await canal.escribir([0x49, chip]);  // 'I'
    const r = await canal.leer(4);
    if (r[0] !== 0x49) throw new Error('El cargador no contestó el pedido de identificación.');
    return r.subarray(1, 4);
  }

  // count bloques de 4 KB desde address; cada uno con su CRC-32 (null si no coincide, como read_blocks de Python)
  async function leerBloques(canal, chip, address, count) {
    await canal.escribir([0x52, chip, address >>> 24 & 255, address >>> 16 & 255, address >>> 8 & 255, address & 255, count >>> 24 & 255, count >>> 16 & 255, count >>> 8 & 255, count & 255]);
    const bloques = [];
    for (let i = 0; i < count; i++) {
      const cuadro = await canal.leer(1 + BLOQUE + 4);
      if (cuadro[0] !== 0x44) throw new Error('El lector se descolgó.');  // 'D'
      const datos = cuadro.subarray(1, 1 + BLOQUE);
      const crcRecibido = (cuadro[1 + BLOQUE] << 24 | cuadro[2 + BLOQUE] << 16 | cuadro[3 + BLOQUE] << 8 | cuadro[4 + BLOQUE]) >>> 0;
      bloques.push(crc32(datos) === crcRecibido ? datos : null);
    }
    return bloques;
  }

  const BOOT_AREA = 0xC000;  // debajo del cargador: el firmware se graba desde acá (verificar.py: firmware_sirve)
  function firmwareSirve(datos, capacidadPrograma) {
    const texto = new TextDecoder('latin1').decode(datos);
    if (!(texto.includes('OpenDMR') && texto.includes('DM-32UV') && texto.includes('Radio:DM-32'))) return 'ese archivo no es un firmware OpenDMR para DM-32';
    if (datos.length > capacidadPrograma - BOOT_AREA) return `el firmware (${datos.length} bytes) no entra en la memoria del handy`;
    return null;
  }

  // Qué firmware de DM-32 hay en la memoria de programa (verificar.py: que_tiene)
  function queTiene(programa) {
    const texto = new TextDecoder('latin1').decode(programa);
    if (texto.includes('WaveX DM-32')) return 'WaveX para DM-32';
    if (texto.includes('DM-32UV') && texto.includes('OpenDMR')) return 'OpenDMR para DM-32';
    const m = texto.match(/DM32\.01\.[A-Z0-9]{2,3}\.\d{3}/);
    if (m) return 'Baofeng de fábrica ' + m[0];
    return null;
  }

  // Lee el primer MB de la memoria de programa, con reintentos como leer_handy() de verificar.py
  async function leerPrograma(canal, avanzar) {
    const total = 1 << 20;
    let programa = new Uint8Array(0), fallas = 0;
    while (programa.length < total) {
      const quedan = (total - programa.length) / BLOQUE;
      let bloques;
      try { bloques = await leerBloques(canal, CHIPS.programa, programa.length, Math.min(64, quedan)); }
      catch (e) { bloques = []; }
      const antes = programa.length;
      for (const b of bloques) {
        if (b === null) break;
        const junto = new Uint8Array(programa.length + b.length);
        junto.set(programa); junto.set(b, programa.length); programa = junto;
      }
      fallas = programa.length > antes ? 0 : fallas + 1;
      if (fallas >= 10) throw new Error('La lectura se corta siempre en el mismo lugar: revisá la ficha del cable.');
      avanzar(programa.length / total);
    }
    return programa;
  }

  // ---- verificación completa: handshake, subir lector, acelerar, IDs, firmware actual ----
  async function verificar(canal, opciones = {}) {
    const avisar = opciones.avisar || (() => {});
    const avanzar = opciones.avanzar || (() => {});
    try {
      await esperarArranque(canal, avisar);
      avisar('Subiendo el lector a la memoria del handy…');
      await subirLector(canal, (f) => avanzar(0.05 * f));
      const divisor = await hola(canal);
      if (divisor === null) throw new Error('El lector no arrancó en el handy.');
      avisar('Acelerando la lectura…');
      canal = await acelerar(canal, divisor); // reabrir(): un puerto nuevo (más rápido) con el mismo puerto físico
      avisar('Leyendo las memorias…');
      const idPrograma = await idJedec(canal, CHIPS.programa);
      const idDatos = await idJedec(canal, CHIPS.datos);
      const capacidad = PROGRAMA_OK[idPrograma[2]] || 0;
      const datosOk = DATOS_OK.has((idDatos[1] << 8) | idDatos[2]);
      const resultado = {
        idPrograma: Array.from(idPrograma), idDatos: Array.from(idDatos),
        memoriaProgramaOk: !!capacidad, memoriaDatosOk: datosOk, firmwareActual: null, compatible: false, motivo: '',
      };
      if (!capacidad || !datosOk) {
        resultado.motivo = 'Esas memorias no son las que maneja nuestro firmware. No se puede instalar.';
        return resultado;
      }
      avisar('Leyendo qué firmware tiene ahora (puede tardar unos minutos)…');
      const programa = await leerPrograma(canal, (f) => avanzar(0.05 + 0.95 * f));
      resultado.firmwareActual = queTiene(programa);
      resultado.compatible = true;
      if (!resultado.firmwareActual) resultado.motivo = 'Las memorias son compatibles, pero no encuentro ninguna marca de DM-32 conocida: revisalo con cuidado.';
      return resultado;
    } finally {
      // OWN: canal pasó por reabrir() (otra velocidad): es un puerto distinto del que recibimos, y quien nos llamó
      // cierra ESE (ya no el que sigue realmente abierto) - sin esto, el puerto queda abierto de verdad y el paso
      // siguiente (escribir el firmware) se encuentra "The port is already open"
      await canal.cerrar().catch(() => {});
    }
  }

  const Bootloader = { abrirPuerto, verificar, CHIPS, dumperBytes, queTiene, firmwareSirve, crc32 };
  if (typeof module !== 'undefined') module.exports = Bootloader; else raiz.Bootloader = Bootloader;
})(this);
