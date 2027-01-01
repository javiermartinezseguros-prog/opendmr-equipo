/* MiHandy: lectura y edición del archivo .opendmr (cabecera + imagen de 700 KB de la memoria de la radio).
   Solo se tocan los bytes del dato editado; el resto queda como estaba. */
(function (raiz) {
  'use strict';
  const AJ = typeof module !== 'undefined' ? require('./ajustes.js') : raiz.AJ;
  const CAB = 'OPENDMR-CPS 1\n', TAM = 0xAF000, F = 0x20000;
  const CANAL = 56, BANCO = 128, ZONAS_MAX = 68, A_ZONAS_USO = 0x8010, A_ZONAS = 0x8030;
  const A_CONTACTOS = F + 0x87620, A_GRUPO_LARGO = F + 0x8D620, A_GRUPOS = F + 0x8D6A0;
  const POTENCIAS = ['La de la radio', '50 mW', '500 mW', '1 W', '2 W', '3 W', '4 W', '5 W', '7 W', '10 W', '+W−'];
  const ANALOG = ['FM', 'AM', 'USB', 'LSB'], DIGITAL = { P25: 0xA4, NXDN: 0xA5, M17: 0xA6, YSF: 0xA7, 'D-STAR': 0xA8 };
  const MODOS = ['FM', 'DMR', 'AM', 'USB', 'LSB', 'P25', 'NXDN', 'M17', 'YSF', 'D-STAR'];

  function abrir(bytes) {
    const b = new Uint8Array(bytes);
    if (b.length !== CAB.length + TAM || String.fromCharCode(...b.subarray(0, CAB.length)) !== CAB)
      throw new Error('No es un archivo de la radio (.opendmr) o está incompleto.');
    const m = b.slice(CAB.length);
    return { m, porZona: m[0x806F] <= 4 ? 80 : 16 };
  }
  function guardar(cp) {
    const s = new Uint8Array(CAB.length + TAM);
    for (let i = 0; i < CAB.length; i++) s[i] = CAB.charCodeAt(i);
    s.set(cp.m, CAB.length);
    return s;
  }

  // ---- básicos ----
  const u16 = (m, a) => m[a] | (m[a + 1] << 8);
  const p16 = (m, a, v) => { m[a] = v & 255; m[a + 1] = (v >> 8) & 255; };
  const bit = (m, a, i) => (m[a + (i >> 3)] >> (i & 7)) & 1;
  const pbit = (m, a, i, v) => { if (v) m[a + (i >> 3)] |= 1 << (i & 7); else m[a + (i >> 3)] &= ~(1 << (i & 7)); };
  function nombre(m, a, n = 16) {
    let s = '';
    for (let i = 0; i < n && m[a + i] !== 0xFF && m[a + i] !== 0; i++) s += String.fromCharCode(m[a + i]);
    return s;
  }
  function pnombre(m, a, s, n = 16) {
    const t = String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7E]/g, '').slice(0, n);
    if (!t.trim()) throw new Error('Escribí un nombre.');
    m.fill(0xFF, a, a + n);
    for (let i = 0; i < t.length; i++) m[a + i] = t.charCodeAt(i);
  }
  const deBcd = (bytes) => Number(bytes.map((x) => x.toString(16).padStart(2, '0')).join(''));
  const aBcd = (n) => String(n).padStart(8, '0').match(/../g).map((x) => parseInt(x, 16));

  function tono(m, a) {
    const v = u16(m, a);
    if (v === 0 || v === 0xFFFF) return '';
    if (v & 0x8000) return 'D' + (v & 0x0FFF).toString(16).padStart(3, '0') + (v & 0x4000 ? 'I' : 'N');
    return (parseInt(v.toString(16), 10) / 10).toFixed(1);
  }
  function ptono(m, a, s) {
    s = String(s).trim().toUpperCase().replace(',', '.');
    if (!s) return p16(m, a, 0xFFFF);
    const d = /^D([0-7]{3})([NI])$/.exec(s);
    if (d) return p16(m, a, 0x8000 | (d[2] === 'I' ? 0x4000 : 0) | parseInt(d[1], 16));
    const hz = Number(s);
    if (!(hz >= 60 && hz <= 260)) throw new Error('Subtono: un número como 88.5, o un código como D023N.');
    p16(m, a, parseInt(String(Math.round(hz * 10)), 16));
  }

  // ---- canales ----
  const dirCabBanco = (k) => (k === 0 ? 0x3780 : F + 0x7B1B0 + (k - 1) * (BANCO * CANAL + 16));
  const VFO_A = -1, VFO_B = -2;  // los dos VFO tienen la forma de un canal
  function dirCanal(n) {
    if (n < 0) return 0x7590 + (-n - 1) * CANAL;
    let i = n - 1;
    if (i < BANCO) return 0x3790 + i * CANAL;
    i -= BANCO;
    return F + 0x7B1C0 + 16 * Math.floor(i / BANCO) + i * CANAL;
  }
  const borrado = (m, n) => m.subarray(dirCanal(n), dirCanal(n) + CANAL).every((x) => x === 0xFF);
  function enUso(cp, n) {
    const i = n - 1;
    return n >= 1 && n <= 1024 && !!bit(cp.m, dirCabBanco(i >> 7), i & 127) && !borrado(cp.m, n);
  }
  const canales = (cp) => Array.from({ length: 1024 }, (_, i) => i + 1).filter((n) => enUso(cp, n));

  function canal(cp, n) {
    const m = cp.m, a = dirCanal(n), om = m[a + 37];
    let modo;
    if (m[a + 24] !== 0) modo = Object.keys(DIGITAL).find((k) => DIGITAL[k] === om) || 'DMR';
    else modo = ANALOG[om ^ 0xA0] || 'FM';
    const frec = (o) => deBcd([m[a + o + 3], m[a + o + 2], m[a + o + 1], m[a + o]]) / 100000;
    return {
      n, nombre: nombre(m, a), rx: frec(16), tx: frec(20), modo, potencia: m[a + 25],
      tonoRx: tono(m, a + 32), tonoTx: tono(m, a + 34), grupo: m[a + 43], color: m[a + 44] & 15,
      contacto: u16(m, a + 46), ranura: m[a + 49] & 0x40 ? 2 : 1, soloRx: !!(m[a + 51] & 4), ancho: m[a + 51] & 2 ? 25 : 12.5,
      ocultarFrec: (m[a + 50] >> 2) & 3,  // codeplug.h CODEPLUG_HIDE_FREQ_x: 0 como la radio/zona, 1 mostrar, 2 ocultar
    };
  }
  function ponerCanal(cp, n, campo, v) {
    const m = cp.m, a = dirCanal(n);
    const pbits = (o, mask, on) => { m[a + o] = on ? m[a + o] | mask : m[a + o] & ~mask; };
    switch (campo) {
      case 'nombre': return pnombre(m, a, v);
      case 'rx': case 'tx': {
        const mhz = Number(String(v).replace(',', '.'));
        if (!(mhz >= 18 && mhz < 1000)) throw new Error('Frecuencia en MHz, por ejemplo 145.500.');
        const b = aBcd(Math.round(mhz * 100000)).reverse();
        return m.set(b, a + (campo === 'rx' ? 16 : 20));
      }
      case 'modo': {
        if (!MODOS.includes(v)) throw new Error('Modo desconocido.');
        const digital = v === 'DMR' || v in DIGITAL;
        m[a + 24] = digital ? 1 : 0;
        m[a + 37] = DIGITAL[v] || (ANALOG.indexOf(v) > 0 ? 0xA0 | ANALOG.indexOf(v) : 0);
        if ((v === 'FM' || v === 'DMR') && [0xA0, 0xB0].includes(m[a + 42] & 0xF0)) m[a + 42] = 0;
        return;
      }
      case 'potencia': m[a + 25] = Math.max(0, Math.min(10, v | 0)); return;
      case 'tonoRx': return ptono(m, a + 32, v);
      case 'tonoTx': return ptono(m, a + 34, v);
      case 'grupo': m[a + 43] = v | 0; return;
      case 'color': m[a + 44] = (m[a + 44] & 0xF0) | (v & 15); return;
      case 'contacto': return p16(m, a + 46, v | 0);
      case 'ranura': return pbits(49, 0x40, Number(v) === 2);
      case 'soloRx': return pbits(51, 4, v);
      case 'ancho': return pbits(51, 2, Number(v) === 25);
      case 'ocultarFrec': m[a + 50] = (m[a + 50] & ~0x0C) | ((v & 3) << 2); return;
      default: throw new Error('Campo desconocido: ' + campo);
    }
  }
  const NUEVO = [0, 0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0, 0x16, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0x40, 0];
  function agregarCanal(cp, copiaDe, en) {  // en: número pedido (importación)
    let n = en || 1;
    while (n <= 1024 && enUso(cp, n)) n++;
    if (n > 1024) throw new Error('No entran más canales.');
    const cab = dirCabBanco((n - 1) >> 7);
    if (cp.m.subarray(cab, cab + 16).every((x) => x === 0xFF)) {   // banco nunca usado
      const usados = [];
      for (let i = 0; i < BANCO; i++) if (!borrado(cp.m, ((n - 1) >> 7) * BANCO + i + 1)) usados.push(i);
      cp.m.fill(0, cab, cab + 16);
      usados.forEach((i) => pbit(cp.m, cab, i, 1));
    }
    const a = dirCanal(n);
    if (copiaDe) cp.m.copyWithin(a, dirCanal(copiaDe), dirCanal(copiaDe) + CANAL);
    else {
      cp.m.set(NUEVO, a + 24);
      pnombre(cp.m, a, 'Canal ' + n);
      ponerCanal(cp, n, 'rx', 145.5);
      ponerCanal(cp, n, 'tx', 145.5);
    }
    pbit(cp.m, cab, (n - 1) & 127, 1);
    return n;
  }
  function quitarCanal(cp, n) {
    zonas(cp).filter((z) => z.canales.includes(n)).forEach((z) => ponerZona(cp, z.i, { canales: z.canales.filter((c) => c !== n) }));
    pbit(cp.m, dirCabBanco((n - 1) >> 7), (n - 1) & 127, 0);
  }

  // ---- identidad ----
  const general = (cp) => ({ indicativo: nombre(cp.m, 0xE0, 8), idDmr: cp.m[0xE8] === 0xFF ? '' : deBcd([...cp.m.subarray(0xE8, 0xEC)]) });
  function ponerGeneral(cp, campo, v) {
    if (campo === 'indicativo') return pnombre(cp.m, 0xE0, String(v).toUpperCase(), 8);
    const n = Number(v);
    if (campo !== 'idDmr' || !Number.isInteger(n) || n < 1 || n > 16777215) throw new Error('El ID DMR va de 1 a 16777215.');
    cp.m.set(aBcd(n), 0xE8);
  }

  // ---- APRS (8 lugares de 64 bytes) ----
  const dirAprs = (i) => 0x1588 + (i - 1) * 64;
  const libreAprs = (cp, i) => cp.m[dirAprs(i)] === 0xFF || cp.m[dirAprs(i)] === 0;
  function aprs(cp) {
    const r = [], m = cp.m;
    for (let i = 1; i <= 8; i++) {
      if (libreAprs(cp, i)) continue;
      const a = dirAprs(i);
      r.push({ i, nombre: nombre(m, a, 8), ssid: m[a + 8] & 15, via1: nombre(m, a + 15, 6), ssid1: m[a + 21] & 15,
        via2: nombre(m, a + 22, 6), ssid2: m[a + 28] & 15, comentario: nombre(m, a + 31, 24) });
    }
    return r;
  }
  function ponerAprs(cp, i, campo, v) {
    const m = cp.m, a = dirAprs(i);
    const texto = (o, n) => { if (String(v).trim()) pnombre(m, a + o, v, n); else m.fill(0, a + o, a + o + n); };
    switch (campo) {
      case 'nombre': return pnombre(m, a, v, 8);
      case 'ssid': case 'ssid1': case 'ssid2': m[a + { ssid: 8, ssid1: 21, ssid2: 28 }[campo]] = v & 15; return;
      case 'via1': return texto(15, 6);
      case 'via2': return texto(22, 6);
      case 'comentario': return texto(31, 24);
      default: throw new Error('Campo desconocido: ' + campo);
    }
  }
  function duplicarAprs(cp, de) {
    let i = 1;
    while (i <= 8 && !libreAprs(cp, i)) i++;
    if (i > 8) throw new Error('No entran más de 8 configuraciones APRS.');
    cp.m.copyWithin(dirAprs(i), dirAprs(de), dirAprs(de) + 64);
    return i;
  }

  // ---- zonas ----
  const dirZona = (cp, i) => A_ZONAS + i * (16 + 2 * cp.porZona);
  function zonas(cp) {
    const r = [];
    if (cp.m.subarray(A_ZONAS_USO, A_ZONAS_USO + 32).every((x) => x === 0xFF)) return r;
    for (let i = 0; i < ZONAS_MAX; i++) {
      if (!bit(cp.m, A_ZONAS_USO, i) || cp.m[dirZona(cp, i)] === 0xFF) continue;  // sin nombre: restos de memoria
      const a = dirZona(cp, i), lista = [];
      for (let k = 0; k < cp.porZona && u16(cp.m, a + 16 + 2 * k) >= 1 && u16(cp.m, a + 16 + 2 * k) <= 1024; k++) lista.push(u16(cp.m, a + 16 + 2 * k));
      r.push({ i, nombre: nombre(cp.m, a), canales: lista, ocultarFrec: AJ.zonaOcultarFrec(cp, i) });
    }
    return r;
  }
  function ponerZona(cp, i, datos) {
    const a = dirZona(cp, i);
    if (datos.nombre !== undefined) pnombre(cp.m, a, datos.nombre);
    if (datos.canales) {
      if (datos.canales.length > cp.porZona) throw new Error(`Una zona de este archivo admite hasta ${cp.porZona} canales.`);
      for (let k = 0; k < cp.porZona; k++) p16(cp.m, a + 16 + 2 * k, datos.canales[k] || 0);
    }
  }
  // El firmware lee 80 canales por zona si el byte 0x806F vale 0 a 4 (check_channels_per_zone). Reacomoda las 68 zonas
  function ampliarZonas(cp) {
    if (cp.porZona === 80) return;
    const m = cp.m, fin = A_ZONAS + ZONAS_MAX * 176;
    if (m.subarray(A_ZONAS + ZONAS_MAX * 48, fin).some((x) => x !== 0 && x !== 0xFF)) throw new Error('Hay otros datos donde irían las zonas ampliadas.');
    const viejas = zonas(cp);
    for (let i = 0; i < ZONAS_MAX; i++) { const a = A_ZONAS + i * 176; m.fill(0xFF, a, a + 16); m.fill(0, a + 16, a + 176); }
    if (m.subarray(A_ZONAS_USO, A_ZONAS_USO + 32).every((x) => x === 0xFF)) m.fill(0, A_ZONAS_USO, A_ZONAS_USO + 32);
    cp.porZona = 80;
    for (const z of viejas) { pnombre(m, A_ZONAS + z.i * 176, z.nombre); ponerZona(cp, z.i, { canales: z.canales }); }
  }
  function agregarZona(cp, texto) {
    if (cp.m.subarray(A_ZONAS_USO, A_ZONAS_USO + 32).every((x) => x === 0xFF)) cp.m.fill(0, A_ZONAS_USO, A_ZONAS_USO + 32);
    let i = 0;
    while (i < ZONAS_MAX && bit(cp.m, A_ZONAS_USO, i)) i++;
    if (i === ZONAS_MAX) throw new Error('No entran más zonas.');
    ponerZona(cp, i, { nombre: texto, canales: [] });
    pbit(cp.m, A_ZONAS_USO, i, 1);
    return i;
  }
  const quitarZona = (cp, i) => pbit(cp.m, A_ZONAS_USO, i, 0);

  // Canales para «Recibir datos» del firmware: solo recepción. POCSAG no tiene una frecuencia única: no va.
  const DATOS = [['ACARS 131.550', 131.55, 'AM'], ['VDL2 136.975', 136.975, 'FM']];
  function zonaDatos(cp) {
    if (zonas(cp).some((z) => z.nombre === 'DATOS')) throw new Error('Ya hay una zona DATOS.');
    if (zonas(cp).length >= ZONAS_MAX) throw new Error('No entran más zonas.');
    if (canales(cp).length + DATOS.length > 1024) throw new Error('No entran más canales.');
    const nuevos = DATOS.map(([nom, mhz, modo]) => {
      const n = agregarCanal(cp);
      Object.entries({ nombre: nom, modo, rx: mhz, tx: mhz, soloRx: true }).forEach(([k, v]) => ponerCanal(cp, n, k, v));
      return n;
    });
    const i = agregarZona(cp, 'DATOS');
    ponerZona(cp, i, { canales: nuevos });
    return i;
  }

  // ---- contactos (1..1024) ----
  const dirContacto = (i) => A_CONTACTOS + (i - 1) * 24;
  function contactos(cp) {
    const r = [], m = cp.m;
    for (let i = 1; i <= 1024; i++) {
      const a = dirContacto(i);
      if (m[a] === 0xFF || m[a + 20] > 2) continue;
      const ts = m[a + 23];
      r.push({ i, nombre: nombre(m, a), id: deBcd([...m.subarray(a + 16, a + 20)]), tipo: m[a + 20], ranura: ts & 1 ? 0 : (ts & 2 ? 2 : 1) });
    }
    return r;
  }
  function ponerContacto(cp, i, campo, v) {
    const m = cp.m, a = dirContacto(i);
    if (campo === 'nombre') return pnombre(m, a, v);
    if (campo === 'id') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 16777215) throw new Error('El ID va de 1 a 16777215.');
      return m.set(aBcd(n), a + 16);
    }
    if (campo === 'tipo') { m[a + 20] = v | 0; return; }
    if (campo === 'ranura') { m[a + 23] = (m[a + 23] & ~3) | (Number(v) === 0 ? 1 : Number(v) === 2 ? 2 : 0); return; }
    throw new Error('Campo desconocido: ' + campo);
  }
  function agregarContacto(cp) {
    const usados = new Set(contactos(cp).map((c) => c.i));
    let i = 1;
    while (usados.has(i)) i++;
    if (i > 1024) throw new Error('No entran más contactos.');
    cp.m.set([0, 0, 0, 0xFF], dirContacto(i) + 20);
    ponerContacto(cp, i, 'nombre', 'Contacto ' + i);
    ponerContacto(cp, i, 'id', 1);
    ponerContacto(cp, i, 'tipo', 0);
    return i;
  }
  function quitarContacto(cp, i) {
    canales(cp).forEach((n) => { if (canal(cp, n).contacto === i) ponerCanal(cp, n, 'contacto', 0); });
    grupos(cp).filter((g) => g.contactos.includes(i)).forEach((g) => ponerGrupo(cp, g.i, { contactos: g.contactos.filter((c) => c !== i) }));
    const a = dirContacto(i);
    cp.m.fill(0xFF, a, a + 24);
    cp.m.fill(0, a + 16, a + 20);
  }

  // ---- listas TG (1..76): byte de largo = miembros + 1 (0: libre) ----
  const dirGrupo = (i) => A_GRUPOS + (i - 1) * 80;
  function grupos(cp) {
    const r = [];
    for (let i = 1; i <= 76; i++) {
      const largo = cp.m[A_GRUPO_LARGO + i - 1];
      if (largo === 0 || largo > 33 || cp.m[dirGrupo(i)] === 0xFF) continue;
      const a = dirGrupo(i), lista = [];
      for (let k = 0; k < 32 && u16(cp.m, a + 16 + 2 * k) >= 1 && u16(cp.m, a + 16 + 2 * k) <= 1024; k++) lista.push(u16(cp.m, a + 16 + 2 * k));
      r.push({ i, nombre: nombre(cp.m, a), contactos: lista });
    }
    return r;
  }
  function ponerGrupo(cp, i, datos) {
    const a = dirGrupo(i);
    if (datos.nombre !== undefined) pnombre(cp.m, a, datos.nombre);
    if (datos.contactos) {
      if (datos.contactos.length > 32) throw new Error('Una lista admite hasta 32 contactos.');
      for (let k = 0; k < 32; k++) p16(cp.m, a + 16 + 2 * k, datos.contactos[k] || 0);
      cp.m[A_GRUPO_LARGO + i - 1] = datos.contactos.length + 1;
    }
  }
  function agregarGrupo(cp, texto) {
    const usados = new Set(grupos(cp).map((g) => g.i));
    let i = 1;
    while (usados.has(i)) i++;
    if (i > 76) throw new Error('No entran más listas.');
    ponerGrupo(cp, i, { nombre: texto, contactos: [] });
    return i;
  }
  function quitarGrupo(cp, i) {
    canales(cp).forEach((n) => { if (canal(cp, n).grupo === i) ponerCanal(cp, n, 'grupo', 0); });
    cp.m[A_GRUPO_LARGO + i - 1] = 0;
  }

  const CP = {
    zonaDatos, CAB, TAM, VFO_A, VFO_B, general, ponerGeneral, aprs, ponerAprs, duplicarAprs, POTENCIAS, MODOS, abrir, guardar, canales, canal, ponerCanal, agregarCanal, quitarCanal,
    zonas, ponerZona, agregarZona, ampliarZonas, quitarZona, contactos, ponerContacto, agregarContacto, quitarContacto,
    grupos, ponerGrupo, agregarGrupo, quitarGrupo,
  };
  if (typeof module !== 'undefined') module.exports = CP; else raiz.CP = CP;
})(this);
