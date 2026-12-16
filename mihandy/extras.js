/* Mensajes predefinidos, satélites y temas (sms.h, satellite.c, theme.c del firmware). Solo se tocan los bytes editados. */
(function (raiz) {
  'use strict';
  const AJ = typeof module !== 'undefined' ? require('./ajustes.js') : raiz.AJ;
  const u32 = (m, a) => (m[a] | (m[a + 1] << 8) | (m[a + 2] << 16) | (m[a + 3] << 24)) >>> 0;
  const p32 = (m, a, v) => { for (let i = 0; i < 4; i++) m[a + i] = (v >>> (8 * i)) & 255; };
  const texto = (b) => { let n = b.findIndex((x) => x === 0 || x === 0xFF); if (n < 0) n = b.length; return new TextDecoder().decode(b.subarray(0, n)); };

  // ---- mensajes: "SMS1", 16 frases de 64 bytes; bandejas de 32 registros de 512 ----
  const SMS = 0x30000, FRASES = SMS + 0x40, hayMarca = (cp) => u32(cp.m, SMS) === 0x31534D53;
  const frases = (cp) => Array.from({ length: 16 }, (_, i) => (hayMarca(cp) ? texto(cp.m.subarray(FRASES + 64 * i, FRASES + 64 * i + 64)) : ''));
  function ponerFrase(cp, i, v) {
    const b = new TextEncoder().encode(v.trim());
    if (b.length > 63) throw new Error('El mensaje es muy largo (hasta 63 letras; las acentuadas cuentan doble).');
    if (!hayMarca(cp)) { cp.m.fill(0xFF, SMS, FRASES + 16 * 64); p32(cp.m, SMS, 0x31534D53); }
    cp.m.fill(0xFF, FRASES + 64 * i, FRASES + 64 * i + 64);
    if (b.length) { cp.m.set(b, FRASES + 64 * i); cp.m[FRASES + 64 * i + b.length] = 0; }
  }
  function bandeja(cp, enviados) {
    const r = [];
    for (let k = 0; k < 32 && hayMarca(cp); k++) {
      const a = SMS + (enviados ? 0x5000 : 0x1000) + 512 * k;
      if (cp.m[a] !== 0xA5) continue;
      r.push({ orden: u32(cp.m, a + 4), hora: u32(cp.m, a + 8), con: texto(cp.m.subarray(a + 24, a + 48)) || String(u32(cp.m, a + (enviados ? 16 : 12))), texto: texto(cp.m.subarray(a + 48, a + 512)) });
    }
    return r.sort((x, y) => y.orden - x.orden);
  }

  // ---- satélites: hasta 25 registros de 100 bytes en el bloque 3 (largo 2520) ----
  const LARGO_SAT = 2520, ALFA = '0123456789. +-*';
  const comprimir = (s, n) => { const t = s.padEnd(2 * n); return Uint8Array.from({ length: n }, (_, i) => { const x = (c) => { const k = ALFA.indexOf(c); return k < 0 ? 11 : k; }; return (x(t[2 * i]) << 4) | x(t[2 * i + 1]); }); };
  const orbita = (l1, l2) => [comprimir(l1.slice(18, 20) + l1.slice(20, 32) + l1.slice(33, 43), 12),
    comprimir(l2.slice(8, 16) + l2.slice(17, 25) + l2.slice(26, 33) + l2.slice(34, 42) + l2.slice(43, 51) + l2.slice(52, 63) + l2.slice(63, 68), 28)];
  const CATALOGO = { ISS: 25544, 'SO-50': 27607, 'AO-91': 43017, 'AO-123': 61781, 'PO-101': 43678, 'IO-86': 40931, LilacSat: 40908, 'AO-27': 22825, 'SONATE-2': 59112,
    'TEVEL2-1': 63217, 'TEVEL2-2': 63219, 'TEVEL2-3': 63218, 'TEVEL2-4': 63213, 'TEVEL2-5': 63214, 'TEVEL2-6': 63215, 'TEVEL2-7': 63238, 'TEVEL2-8': 63239, 'TEVEL2-9': 63237 };
  const CAMPOS_SAT = { bajada: 48, subida: 52, aprsBajada: 60, aprsSubida: 64, tono: 56, activacion: 58 };
  const datosSat = (cp) => { const b = AJ.buscar(cp, 3); return b.datos !== undefined && b.largo === LARGO_SAT ? b.datos : null; };
  function satelites(cp) {
    const d = datosSat(cp), r = [];
    for (let i = 0; d !== null && i < 25; i++) {
      const a = d + 100 * i;
      if (cp.m[a] === 0 || cp.m[a] === 0xFF) break;
      const t = [...cp.m.subarray(a + 8, a + 13)].map((x) => ALFA[x >> 4] + ALFA[x & 15]).join('');
      const dia = new Date(Date.UTC(2000 + Number(t.slice(0, 2)), 0, 1) + (Number(t.slice(2, 5)) - 1) * 86400000);
      const s = { i, nombre: texto(cp.m.subarray(a, a + 8)).trim(), fecha: isNaN(dia) ? '' : dia.toISOString().slice(0, 10) };
      for (const [k, p] of Object.entries(CAMPOS_SAT)) s[k] = p === 56 || p === 58 ? (cp.m[a + p] | (cp.m[a + p + 1] << 8)) / 10 : u32(cp.m, a + p) / 1e6;
      r.push(s);
    }
    return r;
  }
  function ponerSatelite(cp, i, campo, v) {
    const a = datosSat(cp) + 100 * i;
    if (campo === 'nombre') {
      const b = new TextEncoder().encode(String(v).trim());
      if (!b.length || b.length > 8) throw new Error('El nombre del satélite tiene de 1 a 8 letras.');
      cp.m.fill(0x20, a, a + 8); cp.m.set(b, a); return;
    }
    const p = CAMPOS_SAT[campo], n = Number(String(v).replace(',', '.') || 0);
    if (p === 56 || p === 58) {
      if (!(n >= 0 && n < 300)) throw new Error('Tono entre 0 (sin tono) y 254,1 Hz.');
      const x = Math.round(n * 10); cp.m[a + p] = x & 255; cp.m[a + p + 1] = x >> 8;
    } else {
      if (!(n === 0 || (n >= 18 && n < 1300))) throw new Error('Frecuencia en MHz, o 0 si no tiene.');
      p32(cp.m, a + p, Math.round(n * 1e6));
    }
  }
  function agregarSatelites(cp, elegidos) {  // del catálogo; los que ya están (por nombre) se saltean
    if (!datosSat(cp)) {
      const b = AJ.buscar(cp, 3);
      if (b.datos !== undefined) throw new Error('El archivo tiene ese dato con otro tamaño.');
      cp.m.fill(0, AJ.bloque(cp, 3, LARGO_SAT), datosSat(cp) + LARGO_SAT);
    }
    const hay = satelites(cp).map((s) => s.nombre.toUpperCase());
    const nuevos = elegidos.filter((e) => !hay.includes(e.nombre.toUpperCase()));
    if (hay.length + nuevos.length > 25) throw new Error(`Entran 25 satélites: tenés ${hay.length} y elegiste ${nuevos.length}. Quitá o desmarcá algunos.`);
    nuevos.forEach((e, k) => {
      const i = hay.length + k, a = datosSat(cp) + 100 * i;
      cp.m.fill(0, a, a + 100);
      ponerSatelite(cp, i, 'nombre', e.nombre);
      const [l1, l2] = orbita(e.l1, e.l2);
      cp.m.set(l1, a + 8); cp.m.set(l2, a + 20);
      for (const c of Object.keys(CAMPOS_SAT)) ponerSatelite(cp, i, c, e[c]);
      p32(cp.m, a + 68, Math.round(e.otraBajada * 1e6)); p32(cp.m, a + 72, Math.round(e.otraSubida * 1e6));
    });
    return nuevos.length;
  }
  function quitarSatelite(cp, i) {
    const d = datosSat(cp);
    cp.m.copyWithin(d + 100 * i, d + 100 * (i + 1), d + 2500);
    cp.m.fill(0, d + 2400, d + 2500);
  }
  function leerTle(t) {
    const l = t.split(/\r?\n/).map((x) => x.trimEnd()).filter(Boolean), r = [];
    for (let i = 0; i + 1 < l.length; i++) {
      if (l[i].startsWith('1 ') && l[i + 1].startsWith('2 ') && l[i].length >= 68 && l[i + 1].length >= 68) {
        r.push({ nombre: i && !/^[12] /.test(l[i - 1]) ? l[i - 1].trim() : '', catalogo: Number(l[i].slice(2, 7)), l1: l[i], l2: l[i + 1] });
      }
    }
    return r;
  }
  const limpio = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  // solo cambia la órbita de los que ya están; devuelve cuántos y cuáles faltaron
  function actualizarOrbitas(cp, tles) {
    let n = 0;
    const faltan = [];
    for (const s of satelites(cp)) {
      const t = tles.find((x) => x.catalogo === CATALOGO[s.nombre]) || (!CATALOGO[s.nombre] && tles.find((x) => (x.nombre.match(/[^()/]+/g) || []).some((p) => limpio(p) === limpio(s.nombre))));
      if (!t) { faltan.push(s.nombre); continue; }
      const [a1, a2] = orbita(t.l1, t.l2), a = datosSat(cp) + 100 * s.i;
      cp.m.set(a1, a + 8); cp.m.set(a2, a + 20); n++;
    }
    return { n, faltan };
  }

  // para «Actualizar órbitas»: número de catálogo de cada satélite del catálogo incluido
  const CAT = typeof module !== 'undefined' ? require('./catalogo.js') : raiz.CATALOGO_SAT;
  for (const e of CAT.satelites) if (!CATALOGO[e.nombre]) CATALOGO[e.nombre] = e.cat;

  // ---- temas: bloque 0x44540007: versión 1, cantidad, 0, 0 y 14 entradas de 68 bytes ----
  const TIPO = 0x44540007, LARGO_TEMA = 956;
  const COLORES = ['Fondo', 'Líneas', 'Apagado', 'Texto tenue', 'Etiquetas', 'Frecuencia y grupo', 'Texto principal', 'Selección', 'Recibiendo', 'Transmitiendo', 'Aviso', 'Sobre recepción y aviso', 'Sobre la selección', 'Franja', 'Texto de la franja', 'Etiquetas de la franja'];
  const base = (nombre, oscuro, c) => ({ nombre, oscuro, colores: c.split(',').map((x) => '#' + x.toLowerCase()) });
  const INCLUIDOS = [
    base('Deep sea', true, '07131F,1C3448,24425A,8FB0C9,CFE3F1,F4FAFF,F4FAFF,0A84FF,9BE15D,FF5D5D,FFC145,FFFFFF,FFFFFF,0E2A44,F4FAFF,C2DEF2'),
    base('Sunlight', false, 'FFFFFF,7A8696,DDE2E8,2E3A48,101820,000000,000000,0062D6,008A3E,E0102E,8A5600,FFFFFF,FFFFFF,0B3D91,FFFFFF,D4E2F8'),
    base('Clear sky', false, 'FFFFFF,A9B4C2,DCE3EA,506072,223244,0A1724,0A1724,007AFF,009E4A,E0102E,C27B00,FFFFFF,FFFFFF,0B3D91,FFFFFF,D4E2F8'),
    base('Graphite', true, '121316,2C2F35,3A3E45,9EA3AC,D8DBE0,F6F7F8,F6F7F8,FF7A1A,2FE0A0,FF3D5A,FFC83D,FFFFFF,161616,1E2025,F6F7F8,FF9A4D'),
    base('Night amber', true, '050403,2A1E08,3A2A0C,B0802C,E0A940,FFC45C,FFC45C,FFB000,7CD957,FF5A3C,FF8A00,1A1000,140C00,241803,FFC45C,C08A2C'),
    base('High contrast', false, 'FFFFFF,9A9A9A,C8C8C8,3D3D3D,1A1A1A,000000,000000,FFD400,008A3E,D00000,B86E00,FFFFFF,000000,000000,FFFFFF,FFD400'),
  ];
  function entradas(cp) {
    const b = AJ.buscar(cp, TIPO);
    if (b.datos === undefined || b.largo !== LARGO_TEMA || cp.m[b.datos] !== 1) return { d: null, n: 0, lista: [] };
    const n = Math.min(cp.m[b.datos + 1], 14);
    return { d: b.datos, n, lista: Array.from({ length: n }, (_, k) => { const a = b.datos + 4 + 68 * k; return { k, a, id: cp.m[a], marcas: cp.m[a + 1] }; }) };
  }
  const hex = (m, a) => '#' + [...m.subarray(a, a + 3)].map((x) => x.toString(16).padStart(2, '0')).join('');
  function temas(cp) {
    const { lista } = entradas(cp);
    const color = (e) => Array.from({ length: 16 }, (_, j) => hex(cp.m, e.a + 20 + 3 * j));
    const fijos = INCLUIDOS.map((t, id) => {
      const e = lista.find((x) => x.id === id), cambiado = !!(e && e.marcas & 4);
      return { id, nombre: t.nombre, propio: false, cambiado, colores: cambiado ? color(e) : t.colores };
    });
    return fijos.concat(lista.filter((e) => e.id >= 0x40 && e.id < 0x48).map((e) => ({ id: e.id, propio: true, cambiado: false, colores: color(e),
      nombre: texto(cp.m.subarray(e.a + 4, e.a + 20)) || 'Tema ' + (e.id - 0x3F) })));
  }
  function entrada(cp, id) {  // la busca o la agrega al final
    const hay = entradas(cp).lista.find((e) => e.id === id);
    if (hay) return hay.a;
    let { d, n } = entradas(cp);
    if (d === null) { d = AJ.bloque(cp, TIPO, LARGO_TEMA); cp.m.fill(0, d, d + LARGO_TEMA); cp.m[d] = 1; n = 0; }
    if (n >= 14) throw new Error('No entran más temas.');
    const a = d + 4 + 68 * n;
    cp.m.fill(0, a, a + 68); cp.m[a] = id; cp.m[d + 1] = n + 1;
    return a;
  }
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const esOscuro = (c) => { const [r, g, b] = rgb(c); return r * 3 + g * 6 + b < 1280; };
  function ponerColor(cp, id, j, valor) {
    if (!/^#[0-9a-f]{6}$/i.test(valor)) throw new Error('Color no válido.');
    const t = temas(cp).find((x) => x.id === id), colores = t.colores.slice(), a = entrada(cp, id);
    colores[j] = valor;
    colores.forEach((c, k) => cp.m.set(rgb(c), a + 20 + 3 * k));
    cp.m[a + 1] = (cp.m[a + 1] & 2) | 4 | (esOscuro(colores[0]) ? 1 : 0);
  }
  function nuevoTema(cp, copiaDe) {
    const lista = temas(cp);
    let id = 0x40;
    while (lista.some((t) => t.id === id)) id++;
    if (id >= 0x48) throw new Error('Se pueden crear hasta 8 temas propios.');
    const origen = lista.find((t) => t.id === copiaDe) || lista[0], a = entrada(cp, id);
    cp.m.set(new TextEncoder().encode('Mi tema ' + (id - 0x3F)), a + 4);
    origen.colores.forEach((c, k) => cp.m.set(rgb(c), a + 20 + 3 * k));
    cp.m[a + 1] = 4 | (esOscuro(origen.colores[0]) ? 1 : 0);
    return id;
  }
  function nombrarTema(cp, id, v) {
    const b = new TextEncoder().encode(String(v).trim()), a = entrada(cp, id);
    if (!b.length || b.length > 16) throw new Error('El nombre del tema tiene de 1 a 16 letras.');
    cp.m.fill(0, a + 4, a + 20); cp.m.set(b, a + 4);
  }
  function quitarTema(cp, id) {  // propio: se borra; incluido: vuelve a sus colores
    const { d, n, lista } = entradas(cp), e = lista.find((x) => x.id === id);
    if (!e) return;
    cp.m.copyWithin(e.a, e.a + 68, d + 4 + 68 * n);
    cp.m.fill(0, d + 4 + 68 * (n - 1), d + 4 + 68 * n);
    cp.m[d + 1] = n - 1;
  }

  const EXTRAS = { agregarSatelites, frases, ponerFrase, bandeja, satelites, ponerSatelite, quitarSatelite, leerTle, actualizarOrbitas, CATALOGO, COLORES, temas, ponerColor, nuevoTema, nombrarTema, quitarTema };
  if (typeof module !== 'undefined') module.exports = EXTRAS; else raiz.EX = EXTRAS;
})(this);
