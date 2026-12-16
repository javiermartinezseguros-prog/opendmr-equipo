/* Base mundial de IDs DMR, formato "ODID" del firmware (services/dmr_ids.c).
 *
 * Adaptado de tools/ids/id_db.py de OpenDMR.
 * Copyright (C) 2026 Junqiang Shi, VA3BPF / BG8AM. Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the source retains the above copyright notice, the conditions and the
 * disclaimer; binary redistributions reproduce them in their documentation; the name of the copyright holder is not
 * used to endorse derived products; and USE FOR COMMERCIAL PURPOSES IS STRICTLY FORBIDDEN without written permission.
 * THIS SOFTWARE IS PROVIDED "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES ARE DISCLAIMED. IN NO EVENT SHALL THE
 * COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DAMAGES ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE.
 */
(function (raiz) {
  'use strict';
  const VENTANA = 0x900000, CABECERA = VENTANA - 0x1000, MAXIMO = 0x400000, BLOQUE = 0x1000, TROZO = 16;
  const SUFIJO = [0, 5, 10, 15, 19], CAMPOS = ['delta', 'call', 'name', 'place', 'other'], INDICATIVO = /^([A-Z0-9]*[0-9])([A-Z]{0,4})$/;
  const utf8 = new TextEncoder();
  const comparar = (a, b) => { const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
  const ordenar = (l) => l.map((x) => [utf8.encode(x), x]).sort((a, b) => comparar(a[0], b[0])).map((x) => x[1]);
  const porUso = (mapa) => [...mapa].sort((a, b) => b[1] - a[1]).map((x) => x[0]);  // como Counter.most_common()
  const contar = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const CAMBIOS = { 'ß': 'ss', 'ø': 'o', 'Ø': 'O', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D', 'æ': 'ae', 'Æ': 'AE', 'ı': 'i' };
  // los que unicodedata.combining() de Python da distinto de cero (la herramienta original quita esos)
  const COMBINANTES = /[\u{300}-\u{34E}\u{350}-\u{36F}\u{483}-\u{487}\u{591}-\u{5BD}\u{5BF}\u{5C1}-\u{5C2}\u{5C4}-\u{5C5}\u{5C7}\u{610}-\u{61A}\u{64B}-\u{65F}\u{670}\u{6D6}-\u{6DC}\u{6DF}-\u{6E4}\u{6E7}-\u{6E8}\u{6EA}-\u{6ED}\u{711}\u{730}-\u{74A}\u{7EB}-\u{7F3}\u{7FD}\u{816}-\u{819}\u{81B}-\u{823}\u{825}-\u{827}\u{829}-\u{82D}\u{859}-\u{85B}\u{898}-\u{89F}\u{8CA}-\u{8E1}\u{8E3}-\u{8FF}\u{93C}\u{94D}\u{951}-\u{954}\u{9BC}\u{9CD}\u{9FE}\u{A3C}\u{A4D}\u{ABC}\u{ACD}\u{B3C}\u{B4D}\u{BCD}\u{C3C}\u{C4D}\u{C55}-\u{C56}\u{CBC}\u{CCD}\u{D3B}-\u{D3C}\u{D4D}\u{DCA}\u{E38}-\u{E3A}\u{E48}-\u{E4B}\u{EB8}-\u{EBA}\u{EC8}-\u{ECB}\u{F18}-\u{F19}\u{F35}\u{F37}\u{F39}\u{F71}-\u{F72}\u{F74}\u{F7A}-\u{F7D}\u{F80}\u{F82}-\u{F84}\u{F86}-\u{F87}\u{FC6}\u{1037}\u{1039}-\u{103A}\u{108D}\u{135D}-\u{135F}\u{1714}-\u{1715}\u{1734}\u{17D2}\u{17DD}\u{18A9}\u{1939}-\u{193B}\u{1A17}-\u{1A18}\u{1A60}\u{1A75}-\u{1A7C}\u{1A7F}\u{1AB0}-\u{1ABD}\u{1ABF}-\u{1ACE}\u{1B34}\u{1B44}\u{1B6B}-\u{1B73}\u{1BAA}-\u{1BAB}\u{1BE6}\u{1BF2}-\u{1BF3}\u{1C37}\u{1CD0}-\u{1CD2}\u{1CD4}-\u{1CE0}\u{1CE2}-\u{1CE8}\u{1CED}\u{1CF4}\u{1CF8}-\u{1CF9}\u{1DC0}-\u{1DFF}\u{20D0}-\u{20DC}\u{20E1}\u{20E5}-\u{20F0}\u{2CEF}-\u{2CF1}\u{2D7F}\u{2DE0}-\u{2DFF}\u{302A}-\u{302F}\u{3099}-\u{309A}\u{A66F}\u{A674}-\u{A67D}\u{A69E}-\u{A69F}\u{A6F0}-\u{A6F1}\u{A806}\u{A82C}\u{A8C4}\u{A8E0}-\u{A8F1}\u{A92B}-\u{A92D}\u{A953}\u{A9B3}\u{A9C0}\u{AAB0}\u{AAB2}-\u{AAB4}\u{AAB7}-\u{AAB8}\u{AABE}-\u{AABF}\u{AAC1}\u{AAF6}\u{ABED}\u{FB1E}\u{FE20}-\u{FE2F}\u{101FD}\u{102E0}\u{10376}-\u{1037A}\u{10A0D}\u{10A0F}\u{10A38}-\u{10A3A}\u{10A3F}\u{10AE5}-\u{10AE6}\u{10D24}-\u{10D27}\u{10EAB}-\u{10EAC}\u{10EFD}-\u{10EFF}\u{10F46}-\u{10F50}\u{10F82}-\u{10F85}\u{11046}\u{11070}\u{1107F}\u{110B9}-\u{110BA}\u{11100}-\u{11102}\u{11133}-\u{11134}\u{11173}\u{111C0}\u{111CA}\u{11235}-\u{11236}\u{112E9}-\u{112EA}\u{1133B}-\u{1133C}\u{1134D}\u{11366}-\u{1136C}\u{11370}-\u{11374}\u{11442}\u{11446}\u{1145E}\u{114C2}-\u{114C3}\u{115BF}-\u{115C0}\u{1163F}\u{116B6}-\u{116B7}\u{1172B}\u{11839}-\u{1183A}\u{1193D}-\u{1193E}\u{11943}\u{119E0}\u{11A34}\u{11A47}\u{11A99}\u{11C3F}\u{11D42}\u{11D44}-\u{11D45}\u{11D97}\u{11F41}-\u{11F42}\u{16AF0}-\u{16AF4}\u{16B30}-\u{16B36}\u{16FF0}-\u{16FF1}\u{1BC9E}\u{1D165}-\u{1D169}\u{1D16D}-\u{1D172}\u{1D17B}-\u{1D182}\u{1D185}-\u{1D18B}\u{1D1AA}-\u{1D1AD}\u{1D242}-\u{1D244}\u{1E000}-\u{1E006}\u{1E008}-\u{1E018}\u{1E01B}-\u{1E021}\u{1E023}-\u{1E024}\u{1E026}-\u{1E02A}\u{1E08F}\u{1E130}-\u{1E136}\u{1E2AE}\u{1E2EC}-\u{1E2EF}\u{1E4EC}-\u{1E4EF}\u{1E8D0}-\u{1E8D6}\u{1E944}-\u{1E94A}]/gu;
  const plano = (t) => t.replace(/[ßøØłŁđĐæÆı]/g, (c) => CAMBIOS[c]).normalize('NFKD').replace(COMBINANTES, '').split(/\s+/).filter(Boolean).join(' ');
  const recortar = (t, n = 60) => { if (utf8.encode(t).length <= n) return t; const l = Array.from(t); while (utf8.encode(l.join('')).length > n) l.pop(); return l.join(''); };

  function filas(csv) {  // csv: las filas ya separadas de user.csv
    const r = new Map();
    for (const f of csv) {
      if (f.length < 7 || !/^\d+$/.test(f[0])) continue;
      const id = Number(f[0]);
      if (id < 1000000 || id > 9999999) continue;
      const [nombre, ciudad, estado, pais] = [f[2], f[4], f[5], f[6]].map((c) => recortar(plano(c.trim())));
      r.set(id, { id, call: f[1].trim().toUpperCase(), nombre, ciudad: ciudad.toLowerCase() === 'none' ? '' : ciudad, estado, pais });
    }
    return [...r.values()].sort((a, b) => a.id - b.id);
  }

  class Bits {
    constructor() { this.b = []; this.n = 0; }
    poner(v, ancho) { for (let k = ancho - 1; k >= 0; k--, this.n++) { if (!(this.n & 7)) this.b.push(0); if (Math.floor(v / 2 ** k) % 2) this.b[this.b.length - 1] |= 128 >> (this.n & 7); } }
    volver(n) { this.n = n; this.b.length = (n + 7) >> 3; if (n & 7) this.b[this.b.length - 1] &= 255 << (8 - (n & 7)); }
  }
  function clases(valores) {  // los 4 anchos que menos ocupan
    const v = valores.length ? Float64Array.from(valores).sort() : Float64Array.of(0);
    const hasta = (x) => { let a = 0, b = v.length; while (a < b) { const m = (a + b) >> 1; if (v[m] < x) a = m + 1; else b = m; } return a; };
    let mejor = null;
    for (let a = 0; a < 25; a++) for (let b = a + 1; b < 25; b++) for (let c = b + 1; c < 25; c++) for (let d = c + 1; d < 25; d++) {
      const anchos = [a, b, c, d];
      if ((1 << a) + (1 << b) + (1 << c) + (1 << d) <= v[v.length - 1]) continue;
      let costo = 0, base = 0, lo = 0;
      for (const w of anchos) { const hi = hasta(base + (1 << w)); costo += (hi - lo) * (2 + w); lo = hi; base += 1 << w; }
      if (!mejor || costo < mejor[0]) mejor = [costo, anchos];
    }
    return mejor[1];
  }
  function numero(b, anchos, v) {
    let base = 0;
    for (let i = 0; i < 4; i++) { if (v < base + (1 << anchos[i])) { b.poner(i, 2); b.poner(v - base, anchos[i]); return; } base += 1 << anchos[i]; }
    throw new Error('valor fuera de rango');
  }
  const texto = (b, t) => { const d = utf8.encode(t); b.poner(d.length, 8); for (const c of d) b.poner(c, 8); };
  const u32s = (l) => { const r = new Uint8Array(4 * l.length), v = new DataView(r.buffer); l.forEach((x, i) => v.setUint32(4 * i, x, true)); return r; };
  function unir(partes) { const r = new Uint8Array(partes.reduce((s, p) => s + p.length, 0)); let at = 0; for (const p of partes) { r.set(p, at); at += p.length; } return r; }
  function listaTexto(entradas) {  // cantidad, dónde empieza cada 16ª y las entradas sin repetir el principio
    const cuerpo = [], inicios = [];
    let previa = new Uint8Array(0);
    entradas.forEach((e, i) => {
      let igual = 0;
      if (i % TROZO === 0) inicios.push(cuerpo.length);
      else while (igual < Math.min(previa.length, e.length, 255) && previa[igual] === e[igual]) igual++;
      const resto = e.subarray(igual);
      cuerpo.push(igual, resto.length, ...resto);
      previa = e;
    });
    const antes = 4 + 4 * inicios.length;
    return unir([u32s([entradas.length, ...inicios.map((o) => antes + o)]), Uint8Array.from(cuerpo)]);
  }
  let tabla = null;
  function crc32(d) {
    if (!tabla) tabla = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    let c = 0xFFFFFFFF;
    for (let i = 0; i < d.length; i++) c = tabla[(c ^ d[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // devuelve { base, cuerpo, cabecera, personas }
  function armar(csv) {
    const l = filas(csv);
    if (!l.length) throw new Error('Ese archivo no es la lista de IDs (user.csv).');
    const cuentaPais = new Map();
    l.forEach((x) => contar(cuentaPais, x.pais));
    const paises = porUso(cuentaPais), numPais = new Map(paises.map((c, i) => [c, i]));
    if (paises.length >= 255) throw new Error('Demasiados países en el archivo.');
    const votos = new Map();
    for (const x of l) { const p = Math.floor(x.id / 10000); if (!votos.has(p)) votos.set(p, new Map()); contar(votos.get(p), x.pais); }
    const mapa = new Uint8Array(1000).fill(0xFF);
    for (const [p, c] of votos) mapa[p] = numPais.get(porUso(c)[0]);
    const paisDe = (id) => paises[mapa[Math.floor(id / 10000)]];

    const prefijos = new Map(paises.map((c) => [c, new Map()])), estados = new Map(paises.map((c) => [c, new Set()])), lugares = new Map(paises.map((c) => [c, new Map()]));
    for (const x of l) {
      const m = INDICATIVO.exec(x.call);
      if (m) contar(prefijos.get(paisDe(x.id)), m[1]);
      if (x.estado) estados.get(x.pais).add(x.estado);
      lugares.get(x.pais).set(x.estado + '\u0000' + x.ciudad, [x.estado, x.ciudad]);
    }
    const listaEstados = new Map(paises.map((c) => [c, ordenar([...estados.get(c)])]));
    const numEstado = new Map(paises.map((c) => [c, new Map(listaEstados.get(c).map((s, i) => [s, i]))]));
    const lugarBytes = (c, e, ciudad) => { const n = e ? numEstado.get(c).get(e) : 0xFFFF; return unir([Uint8Array.of(n >> 8, n & 255), utf8.encode(ciudad)]); };
    const listaLugares = new Map(paises.map((c) => [c, [...lugares.get(c).values()].map(([e, ciu]) => ({ k: e + '\u0000' + ciu, b: lugarBytes(c, e, ciu) })).sort((a, b) => comparar(a.b, b.b))]));
    const numLugar = new Map(paises.map((c) => [c, new Map(listaLugares.get(c).map((p, i) => [p.k, i]))]));
    const listaPrefijos = new Map(paises.map((c) => [c, porUso(prefijos.get(c))]));
    const numPrefijo = new Map(paises.map((c) => [c, new Map(listaPrefijos.get(c).map((p, i) => [p, i]))]));
    const cuentaNombre = new Map();
    l.forEach((x) => contar(cuentaNombre, x.nombre));
    const nombres = porUso(cuentaNombre).filter((n) => cuentaNombre.get(n) > 1), numNombre = new Map(nombres.map((n, i) => [n, i]));
    const claveOtro = (x) => x.pais + '\u0000' + x.estado + '\u0000' + x.ciudad;
    const otros = new Map(), otroDato = new Map();
    for (const x of l) if (x.pais !== paisDe(x.id)) { contar(otros, claveOtro(x)); otroDato.set(claveOtro(x), x); }
    const listaOtros = porUso(otros), numOtro = new Map(listaOtros.map((k, i) => [k, i]));

    const campos = l.map((x, i) => {
      const p = i ? l[i - 1] : null, c = paisDe(x.id), m = INDICATIVO.exec(x.call), f = { delta: p ? x.id - p.id : null };
      if (p && p.call === x.call) f.call = 0;
      else if (m) { f.call = 2 + numPrefijo.get(c).get(m[1]); f.sufijo = m[2]; } else { f.call = 1; f.callTexto = x.call; }
      if (numNombre.has(x.nombre)) f.name = 1 + numNombre.get(x.nombre); else { f.name = 0; f.nombreTexto = x.nombre; }
      if (p && p.ciudad === x.ciudad && p.estado === x.estado && p.pais === x.pais) f.place = 0;
      else if (x.pais === c) f.place = 2 + numLugar.get(c).get(x.estado + '\u0000' + x.ciudad);
      else { f.place = 1; f.other = numOtro.get(claveOtro(x)); }
      return f;
    });
    const anchos = {};
    for (const k of CAMPOS) anchos[k] = clases(campos.map((f) => f[k]).filter((v) => v !== null && v !== undefined));

    // al empezar un bloque no hay "anterior": el indicativo y el lugar van completos
    function registro(b, i, primero) {
      const x = l[i], c = paisDe(x.id);
      let f = campos[i];
      if (primero) {
        f = Object.assign({}, f);
        const m = INDICATIVO.exec(x.call);
        if (f.call === 0) { if (m) { f.call = 2 + numPrefijo.get(c).get(m[1]); f.sufijo = m[2]; } else { f.call = 1; f.callTexto = x.call; } }
        if (f.place === 0) { if (x.pais === c) f.place = 2 + numLugar.get(c).get(x.estado + '\u0000' + x.ciudad); else { f.place = 1; f.other = numOtro.get(claveOtro(x)); } }
      } else numero(b, anchos.delta, f.delta);
      numero(b, anchos.call, f.call);
      if (f.call === 1) texto(b, f.callTexto);
      else if (f.call >= 2) { let v = 0; for (const ch of f.sufijo) v = v * 26 + ch.charCodeAt(0) - 65; b.poner(f.sufijo.length, 3); b.poner(v, SUFIJO[f.sufijo.length]); }
      numero(b, anchos.name, f.name);
      if (f.name === 0) texto(b, f.nombreTexto);
      numero(b, anchos.place, f.place);
      if (f.place === 1) numero(b, anchos.other, f.other);
    }
    const bloques = [], indice = [];
    for (let i = 0; i < l.length;) {
      const b = new Bits(), primero = i;
      while (i < l.length) {
        const antes = b.n;
        registro(b, i, i === primero);
        if (((b.n + 7) >> 3) + 4 > BLOQUE) { b.volver(antes); break; }
        i++;
      }
      const d = new Uint8Array(BLOQUE).fill(0xFF);
      d.set([0xD1, 0, (i - primero) & 255, (i - primero) >> 8]); d.set(b.b, 4);
      bloques.push(d); indice.push(l[primero].id);
    }

    const tablas = [];
    let largoTablas = 0;
    const sumar = (d) => { const at = BLOQUE * bloques.length + largoTablas, relleno = (4 - (d.length % 4)) % 4; tablas.push(d, new Uint8Array(relleno)); largoTablas += d.length + relleno; return at; };
    const dIndice = sumar(u32s(indice)), dMapa = sumar(mapa), dPaises = sumar(listaTexto(paises.map((c) => utf8.encode(c))));
    const directorio = [];
    for (const c of paises) {
      directorio.push(sumar(listaTexto(listaPrefijos.get(c).map((p) => utf8.encode(p)))), sumar(listaTexto(listaEstados.get(c).map((s) => utf8.encode(s)))), sumar(listaTexto(listaLugares.get(c).map((p) => p.b))));
    }
    const dDirectorio = sumar(u32s(directorio)), dNombres = sumar(listaTexto(nombres.map((n) => utf8.encode(n))));
    const dOtros = sumar(u32s(listaOtros.map((k) => { const x = otroDato.get(k); return numPais.get(x.pais) * 0x1000000 + numLugar.get(x.pais).get(x.estado + '\u0000' + x.ciudad); })));
    let cuerpo = unir([...bloques, ...tablas]);
    const lleno = new Uint8Array(Math.ceil(cuerpo.length / 4096) * 4096).fill(0xFF);
    lleno.set(cuerpo); cuerpo = lleno;
    if (cuerpo.length > MAXIMO) throw new Error('La base no entra en el handy.');
    const base = CABECERA - cuerpo.length, cabecera = new Uint8Array(4096).fill(0xFF);
    const h = unir([Uint8Array.of(79, 68, 73, 68, 1, 0, 0, 0), u32s([l.length, bloques.length, paises.length, base, cuerpo.length]),
      u32s([0, dIndice, dMapa, dPaises, dDirectorio, dNombres, dOtros]), Uint8Array.from(CAMPOS.flatMap((k) => anchos[k])), u32s([crc32(cuerpo)])]);
    cabecera.set(h);
    return { base, cuerpo, cabecera, personas: l.length, dirCabecera: CABECERA };
  }
  const MUNDIAL = { armar, crc32, CABECERA };
  if (typeof module !== 'undefined') module.exports = MUNDIAL; else raiz.MUNDIAL = MUNDIAL;
})(this);
