/* Instalar firmware en el Baofeng UV-32: habla con el cargador de fábrica del chip (nunca lo toca:
   vive en los primeros 4 KB de la flash, protegidos contra escritura), nunca con el firmware propio.
   Protocolo fiel a docs/HARDWARE.md ("Update loader") del repo del firmware, y al mismo protocolo que
   usa instalar-es.html (el flasher propio de Javier, probado) y el flasher público de WaveX: por eso
   se puede reusar sin inventar nada nuevo. Trama AA cmd arg largoAlto largoBajo datos… crcAlto crcBajo
   EF, CRC-16/XMODEM sobre cmd...datos.
   A diferencia del cargador del DM-32 (bootloader.js), este no sabe leer nada de la radio: no hay forma
   de verificar qué firmware tiene puesto ni de confirmar el modelo antes de escribir. "Verificar" acá
   es solo mirar el archivo elegido (tamaño, puntero de pila, punto de entrada): si eso está bien, se
   intenta escribir. */
(function (raiz) {
  'use strict';
  const LENTO = 115200;
  const BLOQUE = 1024, MAX_BLOQUES = 120, MIN_BLOQUES = 5;  // el cargador exige bloques de 1024 en orden
  const LLAVES = { 1: [0x4B, 0x44, 0x48, 0x54], 2: [0x52, 0x42, 0x47, 0x49] };  // "KDHT", "RBGI"
  const ERRORES = { 0xE1: 'la trama llegó dañada o con un largo que no corresponde', 0xE2: 'un bloque llegó fuera de orden',
    0xE3: 'no se pudo grabar ese bloque', 0xE5: 'el cargador no acepta el pedido ahora' };

  function crc16xmodem(bytes) {
    let crc = 0;
    for (const b of bytes) {
      crc ^= b << 8;
      for (let i = 0; i < 8; i++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc;
  }

  // Revuelve un bloque con la llave de docs/HARDWARE.md: bloques 0, 1 y los dos últimos van tal cual;
  // de los del medio, el que es múltiplo de 3 también va tal cual. 00, FF, la llave o su inverso no se tocan.
  function revolver(bloque, k, n) {
    if (k < 2 || k >= n - 2 || k % 3 === 0) return bloque;
    const llave = LLAVES[k % 3];
    for (let i = 0; i < bloque.length; i++) {
      const b = bloque[i], q = llave[i & 3];
      if (b !== 0 && b !== 0xFF && b !== q && b !== (q ^ 0xFF)) bloque[i] = b ^ q;
    }
    return bloque;
  }

  // ---- puerto, con cola propia (igual que firmware.js: nada se pierde al esperar con límite de tiempo) ----
  function envolver(puerto) {
    const lector = puerto.readable.getReader();
    let cola = new Uint8Array(0), muerto = false, error = null;
    (async () => {
      try {
        for (;;) {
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
      // hasta n bytes, esperando hasta ms; puede devolver menos si el tiempo se acaba primero
      async leerHasta(n, ms) {
        const limite = Date.now() + ms;
        while (cola.length < n) {
          if (muerto) throw error || new Error('Se cortó la conexión con la radio.');
          if (Date.now() >= limite) break;
          await new Promise((r) => setTimeout(r, 15));
        }
        const r = cola.slice(0, Math.min(n, cola.length)); cola = cola.slice(r.length); return r;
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

  function empaquetar(cmd, arg, datos) {
    datos = datos || new Uint8Array(0);
    const cuerpo = Uint8Array.from([cmd, arg, (datos.length >>> 8) & 255, datos.length & 255, ...datos]);
    const crc = crc16xmodem(cuerpo);
    return Uint8Array.from([0xAA, ...cuerpo, (crc >>> 8) & 255, crc & 255, 0xEF]);
  }

  // Una respuesta siempre son 8 bytes: AA cmd estado 00 00 crcAlto crcBajo EF.
  async function leerRespuesta(canal, ms) {
    const limite = Date.now() + ms;
    let vistos = [];
    for (;;) {
      const restan = limite - Date.now();
      if (restan <= 0) return { tipo: vistos.length ? 'basura' : 'silencio', crudo: Uint8Array.from(vistos) };
      const b = await canal.leerHasta(1, restan);
      if (!b.length) continue;
      vistos.push(b[0]);
      if (b[0] === 0xAA) break;
    }
    const resto = await canal.leerHasta(7, Math.max(100, limite - Date.now()));
    vistos.push(...resto);
    const crudo = Uint8Array.from(vistos);
    if (resto.length < 7) return { tipo: 'basura', crudo };
    const f = crudo.subarray(crudo.length - 8);
    const crcOk = crc16xmodem(f.subarray(1, 5)) === ((f[5] << 8) | f[6]);
    if (f[3] !== 0 || f[4] !== 0 || !crcOk || f[7] !== 0xEF) return { tipo: 'basura', crudo };
    return { tipo: 'trama', cmd: f[1], estado: f[2], crudo };
  }

  // Manda una orden y devuelve su estado, o null si nunca contestó bien. Un E1 (trama dañada) quiere
  // decir que el cargador no hizo nada: se puede mandar la misma trama de nuevo sin riesgo.
  async function orden(canal, cmd, arg, datos, ms, intentos) {
    const trama = empaquetar(cmd, arg, datos);
    let estado = null;
    for (let i = 1; i <= intentos; i++) {
      canal.vaciar();
      await canal.escribir(trama);
      const r = await leerRespuesta(canal, ms);
      const contesto = r.tipo === 'trama' && r.cmd === cmd;
      estado = contesto ? r.estado : null;
      if (contesto && r.estado !== 0xE1) return estado;
      if (i < intentos) await new Promise((res) => setTimeout(res, 250));
    }
    return estado;
  }

  function rechazo(etapa, estado) {
    const e = new Error('El cargador rechazó "' + etapa + '"' + (estado === null ? ' (no contestó)' : ': ' + (ERRORES[estado] || ('código 0x' + estado.toString(16)))) + '.');
    e.etapa = etapa; e.estado = estado;
    return e;
  }

  // Manda "entrar en modo de actualización" una y otra vez hasta que el cargador contesta: 06 recién
  // prendida (significa que la encontramos), o E5 si ya estaba esperando. null si se agota maxMs.
  async function atraparCargador(canal, maxMs, avisar) {
    const trama = empaquetar(0x42, 0, []);
    const t0 = Date.now();
    let avisado = false;
    while (Date.now() - t0 < maxMs) {
      canal.vaciar();
      await canal.escribir(trama);
      const r = await leerRespuesta(canal, 200);
      if (r.tipo === 'trama' && r.cmd === 0x42) return r.estado;
      if (!avisado && Date.now() - t0 > 4000) { avisado = true; if (avisar) avisar('Esperando que la radio arranque… (apagala y volvé a prenderla si todavía no lo hiciste)'); }
    }
    return null;
  }

  // Solo mira el archivo: tamaño dentro de lo que el cargador acepta (1 a 120 bloques de 1024, y no
  // menos de 5: un firmware real siempre pesa más que eso) y que el puntero de pila y el punto de
  // entrada parezcan de este chip. No hace falta la radio para este paso.
  function validarImagen(bytes) {
    const n = Math.ceil(bytes.length / BLOQUE);
    if (n < MIN_BLOQUES || n > MAX_BLOQUES) return { sirve: false, motivo: 'El tamaño (' + bytes.length.toLocaleString('es-AR') + ' bytes) no es el de un firmware de UV-32: tiene que entrar en 120 bloques de 1024 (122.880 bytes) y pesar bastante más que 5.' };
    if (bytes.length < 8) return { sirve: false, motivo: 'El archivo es demasiado chico para tener puntero de pila y punto de entrada.' };
    const dv = new DataView(bytes.buffer, bytes.byteOffset, 8);
    const pila = dv.getUint32(0, true), entrada = dv.getUint32(4, true);
    if ((pila & 0x2FFE0000) !== 0x20000000) return { sirve: false, motivo: 'El puntero de pila (primeros 4 bytes) no es una dirección de RAM de este chip: no parece un firmware de UV-32.' };
    if ((entrada & 1) !== 1 || entrada < 0x08001000 || entrada >= 0x08001000 + bytes.length) return { sirve: false, motivo: 'El punto de entrada (bytes 4 a 8) no cae dentro de este mismo archivo: no parece un firmware de UV-32.' };
    return { sirve: true, bloques: n };
  }

  // Sube la imagen entera, bloque por bloque (el cargador los exige en orden, de a 1024 bytes, el
  // último relleno con FF). Nunca reinicia la radio sola si un bloque queda mal: avisa y para ahí,
  // para no arriesgar nada más (lo ya grabado bien no hace falta repetirlo si se vuelve a intentar).
  // Los tiempos son los reales de fábrica; "opciones.tiempos" los achica solo en las pruebas (fakeCanal
  // contesta al instante: no hace falta esperar de verdad ahí).
  async function grabarImagen(canal, imagen, opciones = {}) {
    const avisar = opciones.avisar || (() => {}), avanzar = opciones.avanzar || (() => {});
    const T = Object.assign({ entrar: 150000, saludo: 2000, cantidad: 2000, bloque: 6000, terminar: 700, intentosBloque: 4 }, opciones.tiempos);
    const v = validarImagen(imagen);
    if (!v.sirve) throw new Error(v.motivo);
    const n = v.bloques;
    avisar('Buscando la radio… (apagala, esperá dos segundos y volvé a prenderla normal, sin botones)');
    const estadoEntrar = await atraparCargador(canal, T.entrar, avisar);
    if (estadoEntrar === null) throw new Error('No se encontró la radio. Revisá el cable y que esté prendida.');
    avisar('Radio encontrada. Grabando…');
    let estado = await orden(canal, 0x01, 0, Uint8Array.from('BOOTLOADER', (c) => c.charCodeAt(0)), T.saludo, 3);
    if (estado !== 0x06) throw rechazo('saludo', estado);
    estado = await orden(canal, 0x04, 0, Uint8Array.of(n), T.cantidad, 3);
    if (estado !== 0x06) throw rechazo('cantidad de bloques', estado);
    for (let k = 0; k < n; k++) {
      const bloque = new Uint8Array(BLOQUE).fill(0xFF);
      bloque.set(imagen.subarray(k * BLOQUE, Math.min(imagen.length, (k + 1) * BLOQUE)));
      revolver(bloque, k, n);
      let grabado = false, sinContestar = false;
      for (let i = 1; i <= T.intentosBloque && !grabado; i++) {
        estado = await orden(canal, 0x03, k, bloque, T.bloque, 1);
        if (estado === 0x06 || (estado === 0xE2 && sinContestar)) grabado = true;  // "fuera de orden" tras no contestar: ya se había grabado, solo se perdió la respuesta
        else if (estado === null) sinContestar = true;
        else if (estado !== 0xE3 && estado !== 0xE1) throw rechazo('bloque ' + (k + 1) + ' de ' + n, estado);
        if (!grabado && i < T.intentosBloque) await new Promise((r) => setTimeout(r, 250));
      }
      if (!grabado) throw new Error('No se pudo grabar el bloque ' + (k + 1) + ' de ' + n + '. No reinicié la radio: lo ya grabado bien queda, podés volver a intentar.');
      avanzar((k + 1) / n);
    }
    avisar('Terminando…');
    await orden(canal, 0x45, 0, [], T.terminar, 1);  // la radio reinicia sola; puede no contestar, no es un error
    return { bloques: n };
  }

  const UV32Firmware = { abrirPuerto, validarImagen, grabarImagen, crc16xmodem };
  if (typeof module !== 'undefined' && module.exports) module.exports = UV32Firmware; else raiz.UV32Firmware = UV32Firmware;
})(typeof window !== 'undefined' ? window : globalThis);
