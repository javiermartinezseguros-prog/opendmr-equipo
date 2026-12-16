/* Lista de IDs DMR (indicativo y nombre) en el formato "IdN" que lee el firmware (services/dmr_ids.c).
   Solo se usa la primera zona (0x50000, 256 KB): unas 9.700 personas. */
(function (raiz) {
  'use strict';
  const BASE = 0x50000, ESPACIO = 0x40000, LARGO = 31, COMPRIMIDO = Math.floor(LARGO / 4) * 3 + (LARGO % 4), REG = 3 + COMPRIMIDO;
  const MAXIMO = Math.floor((ESPACIO - 12) / REG);
  const LETRAS = ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.';

  // filas: las del CSV de radioid.net ya separadas; prefijos: «722 730»
  function elegir(filas, prefijos) {
    const cab = (filas[0] || []).map((h) => h.toLowerCase().replace(/[\s_]+/g, ''));
    const col = (...n) => cab.findIndex((h) => n.includes(h));
    const id = col('radioid', 'id', 'dmrid'), call = col('callsign', 'call'), nom = col('firstname', 'name'), ape = col('lastname');
    if (id < 0 || call < 0) throw new Error('Ese archivo no es la lista de IDs (user.csv).');
    const pre = String(prefijos).split(/[\s,;]+/).filter(Boolean), vistos = new Set(), r = [];
    for (const f of filas.slice(1)) {
      const n = Number(f[id]);
      if (!Number.isInteger(n) || n < 1 || n > 0xFFFFFF || vistos.has(n) || (pre.length && !pre.some((p) => String(n).startsWith(p)))) continue;
      vistos.add(n);
      r.push({ id: n, texto: [f[call], f[nom], ape >= 0 ? f[ape] : ''].filter(Boolean).join(' ') });
    }
    return r.sort((a, b) => a.id - b.id);
  }
  function armar(lista) {
    if (!lista.length) throw new Error('No quedó ningún ID con esos prefijos.');
    if (lista.length > MAXIMO) throw new Error(`Son ${lista.length} y entran ${MAXIMO}. Usá menos prefijos.`);
    const b = new Uint8Array(12 + REG * lista.length);
    b.set([0x49, 0x64, 0x4E, 0x4A + REG, 0x30, 0x30, 0x31, 0]);
    new DataView(b.buffer).setUint32(8, lista.length, true);
    lista.forEach((e, i) => {
      const a = 12 + i * REG;
      b[a] = e.id & 255; b[a + 1] = (e.id >> 8) & 255; b[a + 2] = e.id >> 16;
      const t = e.texto.normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, LARGO).padEnd(LARGO);
      const c = [...t].map((x) => { const k = LETRAS.indexOf(x); return k < 0 ? 63 : k; });
      for (let k = 0, o = a + 3; k < LARGO; k += 4, o += 3) {
        const [p, q = 0, r = 0, s = 0] = c.slice(k, k + 4);
        b[o] = (p << 2) | (q >> 4);
        if (k + 1 < LARGO) b[o + 1] = ((q & 15) << 4) | (r >> 2);
        if (k + 2 < LARGO) b[o + 2] = ((r & 3) << 6) | s;
      }
    });
    return b;
  }
  const IDS = { BASE, MAXIMO, elegir, armar };
  if (typeof module !== 'undefined') module.exports = IDS; else raiz.IDS = IDS;
})(this);
