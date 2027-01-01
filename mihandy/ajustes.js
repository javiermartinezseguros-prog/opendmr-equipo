/* Ajustes de radio, imagen de inicio y frecuencias salteadas: dentro del mismo archivo .opendmr.
   Posiciones tomadas de settings.h, custom_data.h y boot_screen.c del firmware. */
(function (raiz) {
  'use strict';
  const BASE = 128 * 1024, AJ = 0x604B, IMG = 1, SALTOS = 0x44540005, LARGO_IMG = 32 + 38400, MAX_SALTOS = 32;
  // 0x4454000B: lo usaba una build de prueba vieja de OpenDMR, nunca fusionada (#139), y puede seguir en algunas
  // radios (la tuya, si la probaste): con ese número ya ocupado, un bloque de otro tamaño rompe la lectura
  const ZONA_OCULTAR_FREC = 0x44540080, ZONAS_MAX = 68; // codeplug.h CODEPLUG_ZONES_MAX: un byte por zona (su i)
  const FM_BLOQUEADA = 0x44540085; // fm_radio.c CUSTOM_DATA_TYPE_FM_BROADCAST_BLOCKED: un byte, nunca escrito por la radio
  const ATAJOS_TIPO = 0x44540002, ATAJOS_CUPOS = 32, ATAJOS_VERSION_MAX = 10, LARGO_ATAJOS = 4 + 4 * ATAJOS_CUPOS;
  const u32 = (m, a) => (m[a] | (m[a + 1] << 8) | (m[a + 2] << 16) | (m[a + 3] << 24)) >>> 0;
  const p32 = (m, a, v) => { for (let i = 0; i < 4; i++) m[a + i] = (v >>> (8 * i)) & 255; };
  const lista = (o) => o.map((t, i) => [i, t]);
  const rango = (a, b, f = String) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, f(a + i)]);
  const horas = rango(-12, 14, (h) => 'UTC ' + (h > 0 ? '+' : '') + h).map(([h, t]) => [64 + h * 4, t]);

  // [clave, etiqueta, grupo, posición, opciones]   ·   {bit} = un Sí/No dentro de una palabra
  const CAMPOS = [
    ['inicio', 'Pantalla de inicio', 'Pantalla', { bit: 2, en: 36 }],
    ['noche', 'Modo noche automático', 'Pantalla', { bit: 15, en: 36 }],
    ['luzModo', 'La luz se prende', 'Pantalla', 71, lista(['Automática', 'Con señal', 'Manual', 'Con las teclas'])],
    ['luzTiempo', 'Apagar la luz', 'Pantalla', 72, rango(0, 30, (s) => (s ? s + ' s' : 'Nunca'))],
    ['brilloDia', 'Brillo de día (%)', 'Pantalla', 74, [0, 100]],
    ['brilloNoche', 'Brillo de noche (%)', 'Pantalla', 75, [0, 100]],
    ['brilloApagada', 'Brillo «apagada» (%)', 'Pantalla', 76, [0, 100]],
    ['sinLeds', 'Apagar las luces LED', 'Pantalla', { bit: 6, en: 36 }],
    ['tonoIni', 'Tono al empezar a hablar', 'Sonido', { bit: 0, en: 13, byte: true }],
    ['tonoFin', 'Tono al soltar', 'Sonido', { bit: 1, en: 13, byte: true }],
    ['micFm', 'Micrófono FM', 'Sonido', 70, rango(0, 31)],
    ['micDmr', 'Micrófono DMR', 'Sonido', 69, rango(0, 20)],
    ['vox', 'VOX (hablar sin PTT)', 'Sonido', 93, rango(0, 13, (n) => (n ? String(n) : 'Apagado'))],
    ['potencia', 'Potencia general', 'Radio', 66, lista(['50 mW', '500 mW', '1 W', '2 W', '3 W', '4 W', '5 W', '7 W', '10 W', '+W−'])],
    ['ampliada', 'Recepción ampliada', 'Radio', { bit: 22, en: 36 }],
    ['pttFijo', 'PTT fijo (un toque)', 'Radio', { bit: 1, en: 36 }],
    ['squelchVhf', 'Silenciador VHF', 'Radio', 98, rango(1, 21)],
    ['squelch220', 'Silenciador 220 MHz', 'Radio', 99, rango(1, 21)],
    ['squelchUhf', 'Silenciador UHF', 'Radio', 100, rango(1, 21)],
    ['escaneoAlPrender', 'Escanear al prender', 'Radio', { bit: 7, en: 36 }],
    ['escaneoEspera', 'Espera del escaneo (s)', 'Radio', 81, [0, 30]],
    ['ahorro', 'Ahorro de batería', 'Energía y hora', 101, rango(0, 5, (n) => (n ? 'Nivel ' + n : 'Apagado'))],
    ['apagadoSolo', 'Apagarse sola', 'Energía y hora', 102, rango(0, 6, (n) => (n ? n * 30 + ' min' : 'Nunca'))],
    ['bloqueo', 'Bloquear teclas (min)', 'Energía y hora', 105, [0, 30]],
    ['encendidoSeguro', 'Encendido seguro', 'Energía y hora', { bit: 14, en: 36 }],
    ['zonaHoraria', 'Zona horaria', 'Energía y hora', 12, horas],
  ];

  const hayAjustes = (cp) => u32(cp.m, AJ) === 0x477B;
  function ajustes(cp) {
    if (!hayAjustes(cp)) return null;
    const r = {};
    for (const [k, , , pos] of CAMPOS) {
      if (typeof pos === 'number') r[k] = k === 'zonaHoraria' ? cp.m[AJ + pos] & 127 : cp.m[AJ + pos];
      else r[k] = !!(u32(cp.m, AJ + pos.en) & (1 << pos.bit));
    }
    return r;
  }
  function ponerAjuste(cp, clave, v) {
    if (!hayAjustes(cp)) throw new Error('Este archivo no tiene ajustes de radio.');
    const campo = CAMPOS.find((c) => c[0] === clave);
    if (!campo) throw new Error('Ajuste desconocido: ' + clave);
    const [, etiqueta, , pos, ops] = campo, m = cp.m;
    if (typeof pos !== 'number') {
      const a = AJ + pos.en, mascara = 1 << pos.bit;
      if (pos.byte) m[a] = v ? m[a] | mascara : m[a] & ~mascara;
      else p32(m, a, v ? u32(m, a) | mascara : u32(m, a) & ~mascara);
      return;
    }
    const n = Number(v);
    const vale = Array.isArray(ops[0]) ? ops.some((o) => o[0] === n) : Number.isInteger(n) && n >= ops[0] && n <= ops[1];
    if (!vale || String(v).trim() === '') throw new Error(`${etiqueta}: valor fuera de rango.`);
    m[AJ + pos] = clave === 'zonaHoraria' ? (m[AJ + pos] & 128) | n : n;
  }

  // ---- bloques de datos propios: "OpenGD77" + 4 bytes, y después tipo, largo, datos ----
  const firma = (m) => String.fromCharCode(...m.subarray(BASE, BASE + 8)) === 'OpenGD77';
  function buscar(cp, tipo) {  // { datos, largo } del bloque, o { libre } donde agregarlo
    const m = cp.m;
    if (!firma(m)) return { libre: 12, nuevo: true };
    let a = 12;
    while (a + 8 <= 0x10000) {
      const t = u32(m, BASE + a), l = u32(m, BASE + a + 4);
      if (t === 0xFFFFFFFF && l === 0xFFFFFFFF) return { libre: a };
      if (l === 0 || l > 0x10000 - a - 8) break;
      if (t === tipo) return { datos: BASE + a + 8, largo: l };
      a += 8 + l;
    }
    return {};
  }
  function bloque(cp, tipo, largo) {
    const b = buscar(cp, tipo);
    if (b.datos !== undefined) {
      if (b.largo !== largo) throw new Error('El archivo tiene ese dato con otro tamaño.');
      return b.datos;
    }
    if (b.libre === undefined || b.libre + 8 + largo > 0x10000) throw new Error('No queda lugar en la memoria de datos.');
    if (b.nuevo) {
      cp.m.fill(0xFF, BASE, BASE + 0x10000);
      cp.m.set([...'OpenGD77'].map((c) => c.charCodeAt(0)).concat(1, 0, 0, 0), BASE);
    }
    p32(cp.m, BASE + b.libre, tipo);
    p32(cp.m, BASE + b.libre + 4, largo);
    return BASE + b.libre + 8;
  }

  // ---- imagen de inicio: 16 colores RGB565 (byte alto primero) + 240 x 320 de 4 bits ----
  function imagen(cp) {
    const b = buscar(cp, IMG);
    if (b.datos === undefined || b.largo !== LARGO_IMG || u32(cp.m, b.datos) === 0xFFFFFFFF) return null;
    return cp.m.subarray(b.datos, b.datos + LARGO_IMG);
  }
  function ponerImagen(cp, datos) {
    if (datos.length !== LARGO_IMG) throw new Error('Imagen mal armada.');
    const a = bloque(cp, IMG, LARGO_IMG);
    cp.m.set(datos, a);
    if (hayAjustes(cp)) ponerAjuste(cp, 'inicio', true);
  }
  function quitarImagen(cp) {
    const b = buscar(cp, IMG);
    if (b.datos !== undefined) cp.m.fill(0xFF, b.datos, b.datos + b.largo);
  }

  // ---- frecuencias que el escaneo de VFO saltea (en unidades de 10 Hz) ----
  function saltos(cp) {
    const b = buscar(cp, SALTOS);
    if (b.datos === undefined || b.largo !== 4 + 4 * MAX_SALTOS) return [];
    const n = u32(cp.m, b.datos);
    return n > MAX_SALTOS ? [] : Array.from({ length: n }, (_, i) => u32(cp.m, b.datos + 4 + 4 * i) / 100000);
  }
  function guardarSaltos(cp, lista_) {
    const a = bloque(cp, SALTOS, 4 + 4 * MAX_SALTOS);
    cp.m.fill(0, a, a + 4 + 4 * MAX_SALTOS);
    p32(cp.m, a, lista_.length);
    lista_.forEach((f, i) => p32(cp.m, a + 4 + 4 * i, Math.round(f * 100000)));
  }
  function agregarSalto(cp, v) {
    const f = Number(String(v).replace(',', '.')), l = saltos(cp);
    if (!(f >= 18 && f < 1000)) throw new Error('Frecuencia en MHz, por ejemplo 145.500.');
    if (l.length >= MAX_SALTOS) throw new Error('No entran más de 32.');
    if (!l.includes(f)) guardarSaltos(cp, l.concat(f));
  }
  const quitarSalto = (cp, i) => guardarSaltos(cp, saltos(cp).filter((_, k) => k !== i));

  // ---- "Ocultar frecuencia" de cada zona (codeplug.h codeplug_zone_hide_freq): 0 como la radio, 1 mostrar, 2 ocultar.
  // Un byte por zona (su índice i, el mismo que CP.zonas() usa para los canales), nunca escrito por el firmware ----
  function zonaOcultarFrec(cp, i) {
    const b = buscar(cp, ZONA_OCULTAR_FREC);
    const v = b.datos === undefined || b.largo !== ZONAS_MAX ? 0 : cp.m[b.datos + i];
    return v <= 2 ? v : 0;
  }
  function ponerZonaOcultarFrec(cp, i, v) {
    const a = bloque(cp, ZONA_OCULTAR_FREC, ZONAS_MAX);
    cp.m[a + i] = v & 3;
  }

  // ---- radio FM comercial (87-108 MHz): bloqueada para siempre desde el CPS, nunca por la radio ----
  function fmBloqueada(cp) {
    const b = buscar(cp, FM_BLOQUEADA);
    return b.datos !== undefined && b.largo === 1 && cp.m[b.datos] !== 0;
  }
  function ponerFmBloqueada(cp, v) {
    const a = bloque(cp, FM_BLOQUEADA, 1);
    cp.m[a] = v ? 1 : 0;
  }

  // ---- atajos de teclado (keymap.c, custom_data CUSTOM_DATA_TYPE_KEYMAP): mantener, ranura (clic derecho) ----
  // Las teclas en el orden del firmware (ui.h): código = posición en esta lista; SIN_TECLA: ninguna asignada
  const TECLAS = ['Verde (Menú)', '3', '2', '1', 'Izquierda', '6', '5', '4', 'Derecha', '9', '8', '7', 'Rojo (Atrás)',
    '#', '0', '*', 'Arriba', 'Abajo', 'SK1', 'SK2', 'PTT'];
  const SIN_TECLA = TECLAS.length; // 21: UI_KEY_COUNT
  const PANTALLA = { canal: 1, vfo: 2, ambas: 3, bloqueado: 4 };
  // [TEXT_KEY_id, dónde actúa, tecla de fábrica, con SK1, con SK2, mantenida]: en el orden de keymap_action_t,
  // desde 1 (0 es KEYMAP_NONE, no se muestra). Si el archivo tiene un atajo guardado con una versión de keymap
  // vieja, se lee tal cual está: no se repiten acá las migraciones que hace el firmware al cargarlo (keymap.c
  // keymap_load()); en un archivo recién leído de una radio con el firmware al día esto no pasa.
  const ACCIONES = [
    ['TEXT_KEY_NUMBER_ENTRY', 'ambas', 13, 0, 0, 0],
    ['TEXT_KEY_CONTACT_LIST', 'ambas', 13, 0, 1, 0],
    ['TEXT_KEY_REVERSE', 'canal', 13, 0, 0, 1],
    ['TEXT_KEY_TS_BANDWIDTH', 'ambas', 15, 0, 0, 0],
    ['TEXT_KEY_TS_CLEAR', 'ambas', 15, 0, 0, 1],
    ['TEXT_KEY_MODE', 'ambas', 15, 1, 0, 0],
    ['TEXT_KEY_TG_SQUELCH_UP', 'ambas', 8, 0, 0, 0],
    ['TEXT_KEY_TG_SQUELCH_DOWN', 'ambas', 4, 0, 0, 0],
    ['TEXT_KEY_POWER_UP', 'ambas', 8, 0, 1, 0],
    ['TEXT_KEY_POWER_DOWN', 'ambas', 4, 0, 1, 0],
    ['TEXT_KEY_POWER_USER', 'ambas', 8, 0, 1, 1],
    ['TEXT_KEY_ZONE_UP', 'canal', 16, 0, 1, 0],
    ['TEXT_KEY_ZONE_DOWN', 'canal', 17, 0, 1, 0],
    ['TEXT_KEY_TX_UP', 'vfo', 16, 0, 1, 0],
    ['TEXT_KEY_TX_DOWN', 'vfo', 17, 0, 1, 0],
    ['TEXT_KEY_TG_FROM_CALL', 'ambas', 19, 0, 0, 0],
    ['TEXT_FM_RADIO', 'ambas', 18, 0, 0, 0],
    ['TEXT_KEY_SCAN_UP', 'ambas', 16, 1, 0, 0],
    ['TEXT_KEY_SCAN_DOWN', 'ambas', 17, 1, 0, 0],
    ['TEXT_KEY_APRS_TOGGLE', 'ambas', 3, 1, 0, 0],
    ['TEXT_KEY_APRS_SEND', 'ambas', 1, 1, 0, 0],
    ['TEXT_KEY_LOCK', 'ambas', 13, 1, 0, 0],
    ['TEXT_KEY_UNLOCK', 'bloqueado', 13, 1, 0, 0],
    ['TEXT_KEY_MONITOR', 'ambas', SIN_TECLA, 0, 0, 0],
    ['TEXT_KEY_MONITOR_HOLD', 'ambas', SIN_TECLA, 0, 0, 0],
    ['TEXT_KEY_P25_HOLD', 'ambas', SIN_TECLA, 0, 0, 0],
    ['TEXT_KEY_VFO_TO_NEW_CHANNEL', 'vfo', SIN_TECLA, 0, 0, 0],
  ];
  function hayAtajosPropios(cp) {
    const b = buscar(cp, ATAJOS_TIPO);
    if (b.datos === undefined || b.largo !== LARGO_ATAJOS) return false;
    const v = u32(cp.m, b.datos);
    return v >= 1 && v <= ATAJOS_VERSION_MAX;
  }
  function atajos(cp) {
    const propio = hayAtajosPropios(cp) ? buscar(cp, ATAJOS_TIPO).datos : null;
    return ACCIONES.map(([textId, pantalla, tk, defSk1, defSk2, defMant], i) => {
      const n = i + 1, base = propio ? propio + 4 + 4 * n : null;
      const tecla = base ? cp.m[base] : tk;
      const mods = base ? cp.m[base + 1] : (defSk1 ? 1 : 0) | (defSk2 ? 2 : 0);
      const mantener = !!(base ? cp.m[base + 2] : defMant);
      return {
        n, textId, pantalla, tecla, sk1: !!(mods & 1), sk2: !!(mods & 2), mantener,
        porDefecto: tecla === tk && !!(mods & 1) === !!defSk1 && !!(mods & 2) === !!defSk2 && mantener === !!defMant,
      };
    });
  }
  // Crea el bloque si hace falta, con todos los cupos de fábrica (como keymap_defaults())
  function basePropia(cp) {
    const a = bloque(cp, ATAJOS_TIPO, LARGO_ATAJOS);
    if (u32(cp.m, a) !== 0xFFFFFFFF) return a;
    p32(cp.m, a, ATAJOS_VERSION_MAX);
    for (let i = 0; i < ATAJOS_CUPOS; i++) {
      const acc = ACCIONES[i - 1], base = a + 4 + 4 * i;
      const [tecla, mods, mantener] = acc ? [acc[2], (acc[3] ? 1 : 0) | (acc[4] ? 2 : 0), acc[5] ? 1 : 0] : [SIN_TECLA, 0, 0];
      cp.m[base] = tecla; cp.m[base + 1] = mods; cp.m[base + 2] = mantener; cp.m[base + 3] = 0;
    }
    return a;
  }
  function escribirAtajo(cp, n, tecla, sk1, sk2, mantener) {
    const a = basePropia(cp), base = a + 4 + 4 * n;
    cp.m[base] = tecla; cp.m[base + 1] = (sk1 ? 1 : 0) | (sk2 ? 2 : 0); cp.m[base + 2] = mantener ? 1 : 0;
  }
  function ponerAtajo(cp, n, datos) {
    const accion = ACCIONES[n - 1];
    if (!accion) throw new Error('Acción desconocida.');
    if (datos.tecla !== SIN_TECLA) {
      // La misma tecla en otra acción de una pantalla en común se la saca a esa otra (keymap_set(), keymap.c)
      atajos(cp).forEach((x) => {
        if (x.n === n || !(PANTALLA[accion[1]] & PANTALLA[x.pantalla])) return;
        if (x.tecla === datos.tecla && x.sk1 === !!datos.sk1 && x.sk2 === !!datos.sk2 && x.mantener === !!datos.mantener) {
          escribirAtajo(cp, x.n, SIN_TECLA, false, false, false);
        }
      });
    }
    escribirAtajo(cp, n, datos.tecla, !!datos.sk1, !!datos.sk2, !!datos.mantener);
  }
  function restaurarAtajo(cp, n) {
    const accion = ACCIONES[n - 1];
    if (!accion) throw new Error('Acción desconocida.');
    escribirAtajo(cp, n, accion[2], !!accion[3], !!accion[4], !!accion[5]);
  }
  // Vuelve a "sin personalizar": el handy usa los atajos de fábrica, como si nunca se hubiera tocado nada
  function restaurarAtajos(cp) {
    const b = buscar(cp, ATAJOS_TIPO);
    if (b.datos !== undefined) cp.m.fill(0xFF, b.datos, b.datos + b.largo);
  }

  // ---- ubicación fija (settings.h location_lat/location_lon): la usa el APRS cuando no hay señal de GPS
  //      (services/aprs.c fixed_position(), si el canal APRS no tiene su propia posición fija cargada).
  //      Fixed point de 32 bits: bit de signo, 8 bits enteros, 23 bits de fracción sobre 100000. ----
  const UBICACION_SIN = 0x7F000000, UBICACION_LAT = 4, UBICACION_LON = 8;
  function ubicacionDecodificar(n) {
    if (n === UBICACION_SIN) return null;
    const v = ((n & 0x7FFFFFFF) >>> 23) + (n & 0x7FFFFF) / 100000;
    return (n & 0x80000000) ? -v : v;
  }
  function ubicacionCodificar(grados) {
    const neg = grados < 0, abs = Math.abs(grados), entero = Math.floor(abs), frac = Math.round((abs - entero) * 100000);
    return ((neg ? 0x80000000 : 0) | (entero << 23) | frac) >>> 0;
  }
  function ubicacion(cp) {
    if (!hayAjustes(cp)) return null;
    const lat = ubicacionDecodificar(u32(cp.m, AJ + UBICACION_LAT)), lon = ubicacionDecodificar(u32(cp.m, AJ + UBICACION_LON));
    return lat === null || lon === null ? null : { lat, lon };
  }
  function ponerUbicacion(cp, lat, lon) {
    if (!hayAjustes(cp)) throw new Error('Este archivo no tiene ajustes de radio.');
    if (String(lat).trim() === '' || String(lon).trim() === '') { p32(cp.m, AJ + UBICACION_LAT, UBICACION_SIN); p32(cp.m, AJ + UBICACION_LON, UBICACION_SIN); return; }
    const la = Number(lat), lo = Number(lon);
    if (!(la >= -90 && la <= 90)) throw new Error('La latitud va de -90 a 90 (vacío: sin ubicación fija).');
    if (!(lo >= -180 && lo <= 180)) throw new Error('La longitud va de -180 a 180 (vacío: sin ubicación fija).');
    p32(cp.m, AJ + UBICACION_LAT, ubicacionCodificar(la)); p32(cp.m, AJ + UBICACION_LON, ubicacionCodificar(lo));
  }

  const AJUSTES = {
    buscar, bloque, CAMPOS, ajustes, ponerAjuste, imagen, ponerImagen, quitarImagen, saltos, agregarSalto, quitarSalto, LARGO_IMG,
    zonaOcultarFrec, ponerZonaOcultarFrec,
    fmBloqueada, ponerFmBloqueada,
    TECLAS, SIN_TECLA, atajos, ponerAtajo, restaurarAtajo, restaurarAtajos,
    ubicacion, ponerUbicacion,
  };
  if (typeof module !== 'undefined') module.exports = AJUSTES; else raiz.AJ = AJUSTES;
})(this);
