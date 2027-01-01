/* Instalar firmware: graba opendmr.bin por el cable, pidiéndoselo al firmware que ya está corriendo (distinto de
   bootloader.js, que habla con el cargador del chip al prender la radio, antes de que corra ningún firmware).
   Protocolo fiel a tools/debug/fw_update.py y services/serial_update.c del repo del firmware: el "instalador"
   (abajo en base64, de tools/debug/updater/updater.bin, sin tocar) se sube a una zona fija de RAM y hace de grabador.
   Versión más simple que fw_update.py a propósito: sin la escalera de "bajar de velocidad si el cable pierde bytes"
   ni la recuperación de una actualización cortada a mitad (eso, por ahora, sigue por tools/debug/fw_update.py). */
(function (raiz) {
  'use strict';
  const UART_CLOCK = Math.floor(84000000 / 16);  // 5 250 000
  const FAST_DIVISORS = [7, 14, 21];              // 750000, 375000, 250000 baudios
  const LENTO = 115200;
  const SECTOR = 4096;
  const FLASH_BASE = 0xC000, FLASH_END = 0x100000;
  const DATA_FLAG = 0x80000000;  // updater.c: una dirección de la memoria de datos, no la de programa
  const DATA_BASE = 0x200000, DATA_END = 0x280000;  // src/services/fwdata.h
  const DATA_MAGIC = 'ODMRDAT1';
  const UPDATER_AREA = 0x44400;
  const ERRORES = { 1: 'el sector llegó dañado', 2: 'la dirección queda fuera del área del firmware', 3: 'al releerlo salió distinto', 4: 'la memoria estaba ocupada', 5: 'el pedido se cortó' };

  // El "instalador" (tools/debug/updater/updater.bin, de updater.c): se sube a la RAM del handy y graba los sectores.
  const UPDATER_B64 = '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';
  function updaterBytes() {
    const bin = atob(UPDATER_B64), b = new Uint8Array(bin.length);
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
  const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const u16 = (n) => [(n >>> 8) & 255, n & 255];
  const leerU32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const contiene = (bytes, marca, desde = 0) => {
    for (let i = desde; i + marca.length <= bytes.length; i++) { let ok = true; for (let j = 0; j < marca.length; j++) if (bytes[i + j] !== marca[j]) { ok = false; break; } if (ok) return i; }
    return -1;
  };

  // ---- puerto, con cola propia (no se pierde ningún byte al esperar con límite de tiempo) ----
  function envolver(puerto) {
    const lector = puerto.readable.getReader();
    let cola = new Uint8Array(0), muerto = false, error = null;
    (async () => {
      try {
        while (true) {
          const { value, done } = await lector.read();
          if (done) { muerto = true; return; }
          const j = new Uint8Array(cola.length + value.length); j.set(cola); j.set(value, cola.length); cola = j;
        }
      } catch (e) { error = e; muerto = true; }
    })();
    return {
      puerto,
      async escribir(bytes) {
        const w = puerto.writable.getWriter();
        try { await w.write(Uint8Array.from(bytes)); } finally { w.releaseLock(); }
      },
      vaciar() { cola = new Uint8Array(0); },
      // n bytes exactos, esperando hasta ms; null si no llegan (y se descartan, como un read() de Python que no completa)
      async leer(n, ms) {
        const limite = Date.now() + ms;
        while (cola.length < n) {
          if (muerto) throw error || new Error('Se cortó la conexión con la radio.');
          if (Date.now() >= limite) { cola = new Uint8Array(0); return null; }
          await espera(15);
        }
        const r = cola.slice(0, n); cola = cola.slice(n); return r;
      },
      // los n bytes después de la marca, esperando hasta que aparezcan (hasta ms); null si no (y se descarta la cola)
      async tras(marca, n, ms) {
        const limite = Date.now() + ms;
        while (true) {
          const i = contiene(cola, marca);
          if (i >= 0 && cola.length >= i + marca.length + n) { const r = cola.slice(i + marca.length, i + marca.length + n); cola = cola.slice(i + marca.length + n); return r; }
          if (muerto) throw error || new Error('Se cortó la conexión con la radio.');
          if (Date.now() >= limite) { cola = new Uint8Array(0); return null; }
          await espera(15);
        }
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

  // ---- handshake con el firmware ya corriendo: pide "DUUPD!" y sube el instalador (services/serial_update.c) ----
  async function arrancar(canal) {
    canal.vaciar();
    await canal.escribir([0x44, 0x55, 0x55, 0x50, 0x44, 0x21]);  // 'DUUPD!'
    const tras = await canal.tras([0x44, 0x55], 1, 4000);  // 'DU' + 1 byte de estado
    if (tras && tras[0] === 0) throw new Error('La radio rechazó el pedido: está transmitiendo.');
    const area8 = await canal.tras([0x55, 0x50, 0x4C, 0x31], 8, 3000);  // 'UPL1' + área(4) + tamaño(4)
    if (!area8) throw new Error('La radio no contestó al pedido de actualizar. Si quedó a mitad de una actualización anterior, apagala, volvé a prenderla, y probá con tools/debug/fw_update.py por la terminal (ahí sí se puede retomar).');
    const area = leerU32(area8, 0), tamaño = leerU32(area8, 4);
    const instalador = updaterBytes();
    if (area !== UPDATER_AREA || instalador.length + SECTOR + 256 > tamaño) throw new Error('El firmware ofrece un lugar distinto del que necesita el instalador: no coincide.');
    await canal.escribir([0x4C, ...u32(area), ...u32(instalador.length), ...instalador, ...u32(crc32(instalador))]);  // 'L'
    const k = await canal.leer(1, 5000);
    if (!k || k[0] !== 0x4B) throw new Error('El cargador no aceptó el instalador.');
    await canal.escribir([0x4A, ...u32(area)]);  // 'J'
    const j = await canal.leer(1, 5000);
    if (!j || j[0] !== 0x4A) throw new Error('El cargador no arrancó el instalador.');
    const listo = await canal.tras([0x55, 0x50, 0x44, 0x31], 0, 3000);  // 'UPD1'
    if (!listo) throw new Error('El instalador no arrancó.');
  }

  async function intentarVelocidad(canalLento, divisor, baud) {
    canalLento.vaciar();
    await canalLento.escribir([0x53, ...u16(divisor)]);  // 'S' + divisor (2 bytes)
    const r = await canalLento.leer(1, 3000);
    if (!r || r[0] !== 0x53) throw new Error('El instalador no contestó al pedido de cambiar de velocidad.');
    await espera(20);
    const rapido = await canalLento.reabrir(baud);
    await espera(50);
    rapido.vaciar();
    await rapido.escribir([0x48]);  // 'H'
    const vista = await rapido.tras([0x55, 0x50, 0x44, 0x31], 0, 300);  // 'UPD1'
    if (vista) {
      await rapido.escribir([0x59]);  // 'Y'
      const y = await rapido.tras([0x59], 0, 300);
      if (y) return { canal: rapido, acelerado: true };
    }
    await espera(2000);  // la radio vuelve sola a 115200 si no le llegó la confirmación
    const vuelto = await rapido.reabrir(LENTO);
    vuelto.vaciar();
    await vuelto.escribir([0x48]);
    const confirmado = await vuelto.tras([0x55, 0x50, 0x44, 0x31], 0, 2000);
    if (!confirmado) throw new Error('Se perdió la conexión al cambiar de velocidad. Apagá y volvé a prender la radio, y probá de nuevo.');
    return { canal: vuelto, acelerado: false };
  }
  async function acelerarVelocidad(canal, avisar) {
    for (const divisor of FAST_DIVISORS) {
      const baud = Math.floor(UART_CLOCK / divisor);
      avisar('Probando ' + baud + ' baudios…');
      const r = await intentarVelocidad(canal, divisor, baud);
      canal = r.canal;
      if (r.acelerado) return canal;
    }
    return canal;  // se queda en 115200: más lento, pero anda
  }

  async function crcSector(canal, direccion) {
    for (let intento = 0; intento < 4; intento++) {
      canal.vaciar();
      await canal.escribir([0x43, ...u32(direccion)]);  // 'C'
      const r = await canal.leer(5, 1000);
      if (r && r[0] === 0x43) return leerU32(r, 1);
      await espera(50);
    }
    throw new Error('No contestó al comprobar el sector 0x' + direccion.toString(16) + '.');
  }
  async function escribirSector(canal, direccion, datos) {
    const quiero = crc32(datos);
    let ultimoError = null;
    for (let intento = 0; intento < 4; intento++) {
      canal.vaciar();
      await canal.escribir([0x57, ...u32(direccion), ...datos, ...u32(quiero)]);  // 'W'
      const r = await canal.leer(1, 10000);
      if (r && r[0] === 0x4B) return;  // 'K'
      if (r && r[0] === 0x45) {  // 'E'
        const e = await canal.leer(1, 1000);
        ultimoError = e ? e[0] : 5;
        if (ultimoError !== 1 && ultimoError !== 5) throw new Error('Sector 0x' + direccion.toString(16) + ': ' + (ERRORES[ultimoError] || ultimoError) + '.');
        continue;
      }
      await espera(50);
      if (await crcSector(canal, direccion) === quiero) return;  // la respuesta se perdió, pero sí se grabó
    }
    throw new Error('Sector 0x' + direccion.toString(16) + ': ' + (ultimoError !== null ? (ERRORES[ultimoError] || ultimoError) : 'no contestó') + '.');
  }
  async function progreso(canal, hecho, total) {
    await canal.escribir([0x50, ...u16(hecho), ...u16(total)]);  // 'P'
    const r = await canal.leer(1, 500);
    if (!r) canal.vaciar();
  }
  async function reiniciar(canal) {
    try {
      await canal.escribir([0x42]);  // 'B'
      await canal.leer(1, 5000);
      canal = await canal.reabrir(LENTO); // último uso del puerto: se cierra en el finally de acá abajo
      const pares = [[0x14010000, 0x5ADA7200], [0x14010010, 0], [0x14010008, 0xC0000000], [0x14010000, 0]];
      const limite = Date.now() + 15000;
      while (Date.now() < limite) {
        let ok = true;
        for (const [direccion, valor] of pares) {
          const linea = new TextEncoder().encode('mem set 0x' + direccion.toString(16) + ' 4 0x' + valor.toString(16));
          await espera(50);
          canal.vaciar();
          await canal.escribir([0x44, 0x74, ...u16(linea.length), ...linea]);  // 'Dt'
          let vista = await canal.tras([0x44, 0x74], 0, 300);
          if (!vista) {
            await canal.escribir([0x44, 0x56, ...u32(direccion), 4, ...u32(valor)]);  // 'DV'
            vista = await canal.tras([0x44, 0x56], 0, 300);
            if (!vista) { ok = false; break; }
          }
        }
        if (ok) return;
      }
      throw new Error('La radio no volvió después de reiniciar: puede que el watchdog la siga reiniciando sola. Apagala y prendela a mano.');
    } finally {
      await canal.cerrar().catch(() => {});
    }
  }

  // ---- todo junto: imagenCompleta es el opendmr.bin, datosCompletos el opendmr_data.bin (los dos Uint8Array, tal
  // cual los compila `make`); datosCompletos es opcional (sin letras con tilde ni códec si no se manda) ----
  async function actualizar(canal, imagenCompleta, datosCompletos, opciones = {}) {
    const avisar = opciones.avisar || (() => {});
    const avanzar = opciones.avanzar || (() => {});
    let imagen = imagenCompleta;
    if (imagen.length >= 9 && String.fromCharCode(...imagen.subarray(0, 9)) === 'BFUV32-V2') imagen = imagen.subarray(0x100);
    if (contiene(imagen, new TextEncoder().encode('DM32-SERIAL-UPDATE-LOADER-1')) < 0) throw new Error('Este archivo no tiene el cargador por cable: con este firmware no se puede instalar así.');
    let relleno = imagen;
    if (relleno.length % SECTOR) { const r = new Uint8Array(Math.ceil(relleno.length / SECTOR) * SECTOR).fill(0xFF); r.set(relleno); relleno = r; }
    if (FLASH_BASE + relleno.length > FLASH_END) throw new Error('El firmware es demasiado grande para la memoria del handy.');
    const programa = [];
    for (let i = 0; i < relleno.length; i += SECTOR) programa.push([FLASH_BASE + i, relleno.subarray(i, i + SECTOR)]);

    let datosSectores = [];
    if (datosCompletos) {
      if (String.fromCharCode(...datosCompletos.subarray(0, 8)) !== DATA_MAGIC) throw new Error('El archivo de datos no empieza con el encabezado esperado (ODMRDAT1): no es un opendmr_data.bin válido.');
      let datos = datosCompletos;
      if (datos.length % SECTOR) { const r = new Uint8Array(Math.ceil(datos.length / SECTOR) * SECTOR).fill(0xFF); r.set(datos); datos = r; }
      if (DATA_BASE + datos.length > DATA_END) throw new Error('El archivo de datos es demasiado grande para la memoria del handy.');
      for (let i = 0; i < datos.length; i += SECTOR) datosSectores.push([(DATA_FLAG | (DATA_BASE + i)) >>> 0, datos.subarray(i, i + SECTOR)]);
    }
    // el sector del encabezado (el primero) al final: una actualización cortada a mitad no deja un encabezado que
    // coincida con datos a medio escribir (tools/debug/fw_update.py)
    const sectores = datosSectores.slice(1).concat(programa, datosSectores.slice(0, 1));

    avisar('Conectando con el firmware…');
    await arrancar(canal);
    avisar('Acelerando la conexión…');
    canal = await acelerarVelocidad(canal, avisar); // reabrir(): un puerto nuevo (más rápido) con el mismo puerto físico
    try {
      avisar('Escribiendo (no apagues la radio ni saques el cable)…');
      let escritos = 0;
      for (let i = 0; i < sectores.length; i++) {
        const [direccion, datos] = sectores[i];
        if (await crcSector(canal, direccion) !== crc32(datos)) { await escribirSector(canal, direccion, datos); escritos++; }
        await progreso(canal, i + 1, sectores.length);
        avanzar((i + 1) / sectores.length);
      }
      avisar('Comprobando que quedó todo bien…');
      const buscarDistintos = async () => {
        const malos = [];
        for (const [direccion, datos] of sectores) if (await crcSector(canal, direccion) !== crc32(datos)) malos.push(direccion);
        return malos;
      };
      let malos = await buscarDistintos();
      for (let ronda = 0; ronda < 2 && malos.length; ronda++) {
        for (const direccion of malos) await escribirSector(canal, direccion, sectores.find((s) => s[0] === direccion)[1]);
        malos = await buscarDistintos();
      }
      if (malos.length) throw new Error('Quedaron ' + malos.length + ' sectores distintos después de reintentar: no reinicio la radio. Volvé a intentar: lo que ya está bien no se vuelve a escribir.');
      avisar('Reiniciando la radio…');
      await reiniciar(canal); // cierra el puerto por su cuenta, incluso si falla
      return { sectoresEscritos: escritos, sectoresTotales: sectores.length };
    } catch (e) {
      // OWN: canal pasó por reabrir() (otra velocidad): es un puerto distinto del que recibimos, y quien nos llamó
      // cierra ESE (ya no el que sigue realmente abierto) - sin esto, el puerto queda abierto de verdad y el próximo
      // intento se encuentra "The port is already open". reiniciar() ya cierra el suyo en el camino sin error.
      await canal.cerrar().catch(() => {});
      throw e;
    }
  }

  const Firmware = { abrirPuerto, actualizar, updaterBytes, crc32 };
  if (typeof module !== 'undefined') module.exports = Firmware; else raiz.Firmware = Firmware;
})(this);
