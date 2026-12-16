/* Ajustes de radio, imagen de inicio y frecuencias salteadas: dentro del mismo archivo .opendmr.
   Posiciones tomadas de settings.h, custom_data.h y boot_screen.c del firmware. */
(function (raiz) {
  'use strict';
  const BASE = 128 * 1024, AJ = 0x604B, IMG = 1, SALTOS = 0x44540005, LARGO_IMG = 32 + 38400, MAX_SALTOS = 32;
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

  const AJUSTES = { buscar, bloque, CAMPOS, ajustes, ponerAjuste, imagen, ponerImagen, quitarImagen, saltos, agregarSalto, quitarSalto, LARGO_IMG };
  if (typeof module !== 'undefined') module.exports = AJUSTES; else raiz.AJ = AJUSTES;
})(this);
