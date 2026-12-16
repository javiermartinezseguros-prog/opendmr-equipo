/* Archivos de idioma de OpenDMR: casilleros de 16 KB (tools/text/langfile.py tiene el formato). */
(function (raiz) {
  'use strict';
  const TAM = 16384, utf8 = new TextEncoder();
  const crc32 = typeof module !== 'undefined' ? require('./ids_mundial.js').crc32 : raiz.MUNDIAL.crc32;
  const hash = (n) => { let h = 0x811C9DC5; for (let i = 0; i < n.length; i++) h = Math.imul(h ^ n.charCodeAt(i), 0x01000193) >>> 0; return h; };
  function armar(doc) {  // devuelve el casillero listo para grabar
    if (!doc || doc.format !== 1 || !doc.code || !doc.name || !doc.strings) throw new Error('Ese archivo no es un idioma de OpenDMR.');
    const claves = Object.keys(doc.strings), inicio = 92 + 6 * claves.length;
    const textos = claves.map((k) => utf8.encode(doc.strings[k] + '\0'));
    const largo = inicio + textos.reduce((s, t) => s + t.length, 0);
    if (largo > TAM) throw new Error('El idioma no entra en su casillero de 16 KB.');
    const r = new Uint8Array(largo), v = new DataView(r.buffer);
    const campo = (t, at, n) => { const b = utf8.encode(t || ''); if (b.length >= n) throw new Error('Nombre demasiado largo: ' + t); r.set(b, at); };
    r.set(utf8.encode('DM32LANG'));
    campo(doc.code, 16, 8); campo(doc.name, 24, 32); campo(doc.english_name, 56, 24); campo(doc.font, 80, 8);
    v.setUint16(88, claves.length, true);
    let at = inicio;
    claves.forEach((k, i) => { v.setUint32(92 + 6 * i, hash(k), true); v.setUint16(96 + 6 * i, at, true); r.set(textos[i], at); at += textos[i].length; });
    v.setUint32(8, largo, true); v.setUint32(12, crc32(r.subarray(16)), true);
    return r;
  }
  const IDIOMAS = { armar, TAM };
  if (typeof module !== 'undefined') module.exports = IDIOMAS; else raiz.IDIOMAS = IDIOMAS;
})(this);
