/* Repetidoras para el UV-32 (RPXB, 0x1B0000 del firmware, src/main.c): arma la lista desde cualquier
   planilla CSV o TSV con la frecuencia de salida, la de entrada (o el corrimiento), el tono, la señal
   distintiva y la posición - el mismo tipo de planilla que entrega un coordinador de repetidoras o una
   exportación de un sitio como RepeaterBook. docs/FEATURES.md lo describe así: "any CSV with output and
   input frequency or offset, tone, call sign, latitude and longitude". No hace falta internet: el archivo
   ya lo tiene el usuario. */
(function (raiz) {
  'use strict';
  const CSV = typeof module !== 'undefined' ? require('./csv.js') : raiz.CSV;
  const UV32 = typeof module !== 'undefined' ? require('./uv32.js') : raiz.UV32;

  // nombres de columna aceptados por campo, ya en minúsculas y sin acentos (columna() también les saca
  // lo que esté entre paréntesis, así "Frequency (MHz)" coincide con "frequency").
  const CANDIDATOS = {
    salida: ['frequency', 'output freq', 'output frequency', 'downlink', 'rx freq', 'rx frequency', 'freq out', 'output', 'frecuencia', 'frecuencia de salida'],
    entrada: ['input freq', 'input frequency', 'uplink', 'tx freq', 'tx frequency', 'freq in', 'input', 'frecuencia de entrada'],
    corrimiento: ['offset', 'shift', 'duplex offset', 'corrimiento'],
    tono: ['tone', 'ctcss', 'pl', 'ctcss out', 'pl tone', 'tone out', 'tono', 'subtono'],
    senal: ['callsign', 'call sign', 'call', 'señal distintiva', 'indicativo'],
    lat: ['latitude', 'lat', 'latitud', 'latitud sur'],
    lon: ['longitude', 'long', 'lon', 'lng', 'longitud', 'longitud oeste'],
  };

  const normalizar = (s) => String(s).replace(/\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  function columna(cab, nombres) {
    const norm = cab.map(normalizar);
    const normNombres = nombres.map(normalizar);
    for (const n of normNombres) { const i = norm.indexOf(n); if (i >= 0) return i; }
    return -1;
  }

  // "64°12´54"W" (grados, minutos, segundos) además del decimal de siempre - lo usan ENACOM y otras
  // planillas oficiales. Oeste y Sur quedan negativos.
  const RE_GMS = /^(\d+)\s*[°º]\s*(\d+)\s*[´'′]\s*(\d+(?:[.,]\d+)?)\s*["″]\s*([NSEOW])$/i;
  function aDecimal(texto) {
    const t = String(texto).trim();
    const m = RE_GMS.exec(t);
    if (!m) return parseFloat(t.replace(',', '.'));
    const dec = Number(m[1]) + Number(m[2]) / 60 + Number(m[3].replace(',', '.')) / 3600;
    return /[SOW]/i.test(m[4]) ? -dec : dec;
  }

  // texto: contenido del archivo (CSV, TSV o con ;). Todo o nada en los errores de columnas; fila por fila
  // en los datos: una fila con un dato que no sirve se deja afuera (en "descartadas"), no corta el resto.
  function leer(texto) {
    const filas = CSV.leerCsv(texto);
    if (!filas.length) throw new Error('La planilla está vacía.');
    const [cab, ...resto] = filas;
    const col = {};
    for (const campo of ['salida', 'entrada', 'corrimiento', 'tono', 'senal', 'lat', 'lon']) col[campo] = columna(cab, CANDIDATOS[campo]);
    if (col.salida < 0) throw new Error('No encuentro una columna de frecuencia de salida (busco nombres como «Frequency» u «Output Freq»).');
    if (col.entrada < 0 && col.corrimiento < 0) throw new Error('No encuentro ni la frecuencia de entrada ni el corrimiento.');
    if (col.lat < 0 || col.lon < 0) throw new Error('No encuentro latitud y longitud: sin posición no sirven para «las más cercanas».');

    const repetidoras = [], descartadas = [];
    let sinTono = 0;
    resto.forEach((f, k) => {
      const v = (i) => (i >= 0 ? (f[i] || '').trim() : '');
      try {
        const salidaMhz = parseFloat(v(col.salida).replace(',', '.'));
        if (!(salidaMhz > 0)) throw new Error('la frecuencia de salida no es válida');
        const lat = aDecimal(v(col.lat)), lon = aDecimal(v(col.lon));
        if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180)) throw new Error('la latitud o la longitud no es válida');
        let corrimientoMhz;
        if (col.entrada >= 0 && v(col.entrada)) {
          const entradaMhz = parseFloat(v(col.entrada).replace(',', '.'));
          if (!(entradaMhz > 0)) throw new Error('la frecuencia de entrada no es válida');
          corrimientoMhz = entradaMhz - salidaMhz;
        } else if (col.corrimiento >= 0 && v(col.corrimiento)) {
          const c = parseFloat(v(col.corrimiento).replace(',', '.'));
          corrimientoMhz = isNaN(c) ? 0 : c;
        } else corrimientoMhz = 0;

        let tone = 0;
        const tv = v(col.tono);
        if (tv && !/^(csq|none|off|0)$/i.test(tv)) {
          const hz = parseFloat(tv.replace(',', '.'));
          const j = isNaN(hz) ? -1 : UV32.TONOS_CTCSS.findIndex((t) => Math.abs(t - hz) < 0.15);
          if (j >= 0) tone = j + 1; else sinTono++;
        }
        const nombre = v(col.senal).slice(0, 6).toUpperCase() || ('R' + (repetidoras.length + 1));
        repetidoras.push({
          f: Math.round(salidaMhz * 1e5), shift: Math.round(corrimientoMhz * 1e5),
          lat: Math.round(lat * 600000), lon: Math.round(lon * 600000), tone, flags: 0, nombre,
        });
      } catch (e) { descartadas.push({ fila: k + 2, motivo: e.message }); }
    });
    return { repetidoras, descartadas, sinTono };
  }

  const REPUV32 = { leer, CANDIDATOS, aDecimal };
  if (typeof module !== 'undefined') module.exports = REPUV32; else raiz.REPUV32 = REPUV32;
})(this);
