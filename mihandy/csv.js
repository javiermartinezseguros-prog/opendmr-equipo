/* Planillas CSV con las mismas columnas que las de OpenDMR: contactos, listas TG, canales y zonas. */
(function (raiz) {
  'use strict';
  const CP = typeof module !== 'undefined' ? require('./codeplug.js') : raiz.CP;
  const COLS_CANAL = 'Channel Number,Channel Name,Channel Type,Rx Frequency,Tx Frequency,Bandwidth (kHz),Colour Code,Timeslot,Contact,TG List,DMR ID,TS1_TA_Tx,TS2_TA_Tx ID,RX Tone,TX Tone,Squelch,Power,Rx Only,Zone Skip,All Skip,TOT,VOX,No Beep,No Eco,APRS,Latitude,Longitude,Use Location,NAC,Step (kHz),Force DMO,RAN,CAN'.split(',');
  const TIPOS = ['Group', 'Private', 'AllCall'];
  const tipoDeModo = (m) => ({ FM: 'Analogue', DMR: 'Digital' })[m] || m;
  const potencia = (p) => (p === 0 ? 'Master' : CP.POTENCIAS[p].replace(' ', '').replace('−', '-'));
  const plano = (s) => String(s).toLowerCase().replace(/\s|−/g, (c) => (c === '−' ? '-' : ''));

  function leerCsv(texto) {
    const filas = [];
    let fila = [], campo = '', comillas = false;
    const t = texto.replace(/^﻿/, '');
    const primera = t.split('\n')[0];
    const sep = primera.includes('\t') && !primera.includes(',') ? '\t'
      : primera.includes(';') && !primera.includes(',') ? ';' : ',';
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (comillas) { if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') comillas = false; else campo += c; }
      else if (c === '"' && campo === '') comillas = true;  // solo cuenta como comilla de verdad al principio del campo: una " suelta en medio (como en 31°21´56"S) es parte del dato
      else if (c === sep) { fila.push(campo); campo = ''; }
      else if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; }
      else if (c !== '\r') campo += c;
    }
    if (campo || fila.length) filas.push(fila.concat(campo));
    return filas.filter((f) => f.some((x) => x.trim()));
  }
  const armar = (filas) => filas.map((f) => f.map((v) => { const s = String(v ?? ''); return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n') + '\r\n';

  function exportar(cp) {
    const contactos = CP.contactos(cp), grupos = CP.grupos(cp), canales = CP.canales(cp).map((n) => CP.canal(cp, n));
    const nom = (l, i) => (l.find((x) => x.i === i) || {}).nombre || '';
    const filaCanal = (c) => {
      const d = c.modo === 'DMR';
      const v = { 'Channel Number': c.n, 'Channel Name': c.nombre, 'Channel Type': tipoDeModo(c.modo), 'Rx Frequency': c.rx.toFixed(5), 'Tx Frequency': c.tx.toFixed(5),
        'Bandwidth (kHz)': d ? '' : c.ancho, 'Colour Code': d ? c.color : '', Timeslot: d ? c.ranura : '', Contact: d ? nom(contactos, c.contacto) || 'None' : '', 'TG List': d ? nom(grupos, c.grupo) || 'None' : '',
        'RX Tone': c.tonoRx || 'None', 'TX Tone': c.tonoTx || 'None', Power: potencia(c.potencia), 'Rx Only': c.soloRx ? 'Yes' : 'No' };
      return COLS_CANAL.map((k) => v[k] ?? '');
    };
    const conMiembros = (titulo, pref, n, lista) => [[titulo, ...Array.from({ length: n }, (_, i) => pref + (i + 1))], ...lista];
    const nombreCanal = new Map(canales.map((c) => [c.n, c.nombre]));
    return {
      'Contacts.csv': armar([['Contact Name', 'ID', 'ID Type', 'TS Override'], ...contactos.map((c) => [c.nombre, c.id, TIPOS[c.tipo], c.ranura || 'Disabled'])]),
      'TG_Lists.csv': armar(conMiembros('TG List Name', 'Contact', 32, grupos.map((g) => [g.nombre, ...g.contactos.map((i) => nom(contactos, i))]))),
      'Channels.csv': armar([COLS_CANAL, ...canales.map(filaCanal)]),
      'Zones.csv': armar(conMiembros('Zone Name', 'Channel', 80, CP.zonas(cp).map((z) => [z.nombre, ...z.canales.map((n) => nombreCanal.get(n) || '')]))),
    };
  }

  const ORDEN = ['Contact Name', 'TG List Name', 'Channel Number', 'Zone Name'];
  // textos: contenido de uno o varios CSV. Todo o nada: devuelve un codeplug nuevo y el resumen, o un error
  function importar(cp, textos) {
    const nuevo = { m: cp.m.slice(), porZona: cp.porZona };
    // una planilla con zonas de más de 16 canales amplía el archivo a 80
    if (textos.some((x) => { const f = leerCsv(x); return f.length && f[0][0] === 'Zone Name' && f.slice(1).some((r) => r.slice(1).filter((s) => s.trim()).length > nuevo.porZona); })) CP.ampliarZonas(nuevo);
    const tablas = textos.map(leerCsv).filter((f) => f.length);
    for (const t of tablas) if (!ORDEN.includes(t[0][0])) throw new Error('No reconozco esa planilla (primera columna: ' + t[0][0] + ').');
    tablas.sort((a, b) => ORDEN.indexOf(a[0][0]) - ORDEN.indexOf(b[0][0]));
    const cuenta = { contactos: 0, listas: 0, canales: 0, zonas: 0 };
    const buscar = (lista, texto, que) => {
      if (!texto || texto === 'None') return 0;
      const x = lista.find((e) => e.nombre === texto);
      if (!x) throw new Error(`no existe ${que} «${texto}»`);
      return x.i ?? x.n;
    };
    for (const [cab, ...filas] of tablas) {
      filas.forEach((f, k) => {
        const v = (col) => (f[cab.indexOf(col)] ?? '').trim();
        const miembros = () => f.slice(1).map((s) => s.trim()).filter(Boolean);
        try {
          if (cab[0] === 'Contact Name') {
            const id = Number(v('ID')), tipo = Math.max(0, TIPOS.indexOf(v('ID Type')));
            const ya = CP.contactos(nuevo).find((c) => c.nombre === v('Contact Name'));
            const i = ya ? ya.i : CP.agregarContacto(nuevo);
            CP.ponerContacto(nuevo, i, 'nombre', v('Contact Name')); CP.ponerContacto(nuevo, i, 'id', id); CP.ponerContacto(nuevo, i, 'tipo', tipo);
            CP.ponerContacto(nuevo, i, 'ranura', Number(v('TS Override')) || 0);
            cuenta.contactos++;
          } else if (cab[0] === 'TG List Name') {
            const contactos = CP.contactos(nuevo), ya = CP.grupos(nuevo).find((g) => g.nombre === f[0].trim());
            const i = ya ? ya.i : CP.agregarGrupo(nuevo, f[0]);
            CP.ponerGrupo(nuevo, i, { contactos: miembros().map((t) => buscar(contactos, t, 'el contacto')) });
            cuenta.listas++;
          } else if (cab[0] === 'Channel Number') {
            const n = Number(v('Channel Number'));
            if (!Number.isInteger(n) || n < 1 || n > 1024) throw new Error('número de canal inválido');
            if (!CP.canales(nuevo).includes(n)) CP.agregarCanal(nuevo, undefined, n);
            const poner = (campo, valor) => CP.ponerCanal(nuevo, n, campo, valor);
            const hay = (col) => cab.includes(col) && v(col) !== '';
            poner('nombre', v('Channel Name'));
            const tipo = v('Channel Type'), modo = tipo === 'Analogue' ? 'FM' : tipo === 'Digital' ? 'DMR' : tipo;
            poner('modo', modo); poner('rx', v('Rx Frequency')); poner('tx', v('Tx Frequency'));
            if (hay('Bandwidth (kHz)')) poner('ancho', v('Bandwidth (kHz)'));
            if (hay('Colour Code')) poner('color', Number(v('Colour Code')));
            if (hay('Timeslot')) poner('ranura', Number(v('Timeslot')));
            if (hay('Contact')) poner('contacto', buscar(CP.contactos(nuevo), v('Contact'), 'el contacto'));
            if (hay('TG List')) poner('grupo', buscar(CP.grupos(nuevo), v('TG List'), 'la lista TG'));
            for (const [col, campo] of [['RX Tone', 'tonoRx'], ['TX Tone', 'tonoTx']]) if (hay(col)) poner(campo, v(col) === 'None' ? '' : v(col));
            if (hay('Power')) {
              const nivel = /^P([1-9])$/.exec(v('Power'));  // forma corta: P1..P9
              const p = v('Power') === 'Master' ? 0 : nivel ? Number(nivel[1]) : CP.POTENCIAS.findIndex((x) => plano(x) === plano(v('Power')));
              if (p < 0) throw new Error('potencia desconocida: ' + v('Power'));
              poner('potencia', p);
            }
            if (hay('Rx Only')) poner('soloRx', v('Rx Only') === 'Yes');
            cuenta.canales++;
          } else {
            const canales = CP.canales(nuevo).map((n) => CP.canal(nuevo, n)), ya = CP.zonas(nuevo).find((z) => z.nombre === f[0].trim());
            const i = ya ? ya.i : CP.agregarZona(nuevo, f[0]);
            CP.ponerZona(nuevo, i, { canales: miembros().map((t) => buscar(canales, t, 'el canal')) });
            cuenta.zonas++;
          }
        } catch (e) { throw new Error(`${cab[0] === 'Channel Number' ? 'Canales' : cab[0]}, fila ${k + 2}: ${e.message}. No se importó nada.`); }
      });
    }
    return { cp: nuevo, cuenta };
  }

  const CSV = { leerCsv, exportar, importar };
  if (typeof module !== 'undefined') module.exports = CSV; else raiz.CSV = CSV;
})(this);
