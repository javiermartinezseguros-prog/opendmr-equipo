(function () {
  'use strict';
  const VERSION = '0.15.0';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const ICO = {
    canales: 'M4 7h16M4 12h16M4 17h16M9 5v4M15 10v4M7 15v4', zonas: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    contactos: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', listas: 'M9 11a3 3 0 100-6 3 3 0 000 6zM17 12a2.5 2.5 0 100-5M3 20c0-3 3-5 6-5s6 2 6 5M16 15c3 0 5 2 5 5',
    leer: 'M12 4v12M7 11l5 5 5-5M5 20h14',
    vfo: 'M4 9h16v11H4zM7 9l10-6M9 15a2 2 0 104 0 2 2 0 00-4 0M16 13h1', aprs: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
    general: 'M4 4h16v16H4zM9 10a2 2 0 104 0 2 2 0 00-4 0M7 17c0-4 8-4 8 0M16 8h2',
    ajustes: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M16 4v4M8 10v4M18 16v4', escaneo: 'M20 12a8 8 0 11-3-6M20 4v5h-5M8 12h8',
    escribir: 'M12 20V8M7 13l5-5 5 5M5 4h14',
    csv: 'M4 4h16v16H4zM4 9h16M4 15h16M10 4v16',
    depuracion: 'M8 8h8v8a4 4 0 01-8 0zM9 5l2 3M15 5l-2 3M4 12h4M16 12h4M5 19l3-2M19 19l-3-2',
    mensajes: 'M4 5h16v11H9l-5 4z', satelites: 'M5 15l4 4M9 9l6 6M7 11l4-4M13 17l4-4M15 5a4 4 0 014 4M15 2a7 7 0 017 7',
    temas: 'M12 3a9 9 0 100 18c2 0 1-2 2-3s7 1 7-6-4-9-9-9zM7 11h.01M10 7h.01M15 7h.01',
    mapas: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    ids: 'M3 5h18v14H3zM7 15c0-3 6-3 6 0M10 10h.01M15 9h3M15 13h3',
    idiomas: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
    abrir: 'M3 6h6l2 2h10v11H3z', guardar: 'M5 4h11l3 3v13H5zM8 4v5h7M8 20v-6h8v6', ayuda: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9 9a3 3 0 115 2c-2 1-2 2-2 3M12 17h.1',
    mas: 'M12 5v14M5 12h14', duplicar: 'M9 9h11v11H9zM5 15H4V4h11v1', quitar: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
    subir: 'M12 19V5M6 11l6-6 6 6', bajar: 'M12 5v14M6 13l6 6 6-6',
  };
  const ico = (n) => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICO[n]}"/></svg>`;
  const LOGO = '<svg width="30" height="30" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0f766e"/><g fill="#fff"><rect x="15" y="24" width="34" height="32" rx="6"/><rect x="20" y="7" width="8" height="22" rx="3"/></g><circle cx="32" cy="40" r="8" fill="#0f766e"/></svg>';
  // el menú, agrupado por títulos como en la maqueta aprobada
  const MENU = [
    ['Programación', [['canales', 'Canales'], ['zonas', 'Zonas'], ['contactos', 'Contactos'], ['listas', 'Listas TG'], ['vfo', 'VFO'], ['escaneo', 'Escaneo']]],
    ['Comunicación', [['aprs', 'APRS'], ['mensajes', 'Mensajes'], ['satelites', 'Satélites'], ['ids', 'IDs DMR']]],
    ['Mapas', [['mapas', 'Mapas']]],
    ['Radio', [['general', 'General'], ['ajustes', 'Ajustes de radio'], ['temas', 'Temas'], ['idiomas', 'Idiomas'], ['depuracion', 'Depuración']]],
  ];
  const SECCIONES = MENU.flatMap(([, l]) => l);

  let base = null, rellenar = true, cp = null, archivo = '', sucio = false, sec = 'canales', sel = null, buscar = '';

  const tocar = () => { sucio = true; };
  function avisar(t) { $('#aviso').textContent = t; }
  function intentar(f) {  // toda edición pasa por acá: si el dato no vale, se avisa y se vuelve a mostrar el anterior
    let error = '';
    try { f(); tocar(); } catch (e) { error = e.message; }
    pintar();
    avisar(error);
  }

  // ---- diálogos y menú ----
  function cerrarCapa() { $('#capa').innerHTML = ''; }
  function dialogo(titulo, html, botones) {
    $('#capa').innerHTML = `<div class="velo"><div class="dlg" role="dialog" aria-label="${esc(titulo)}"><h3>${esc(titulo)}</h3>${html}<div class="fin"></div></div></div>`;
    botones.forEach(([texto, clase, accion]) => {
      const b = document.createElement('button');
      b.textContent = texto; b.className = clase;
      b.onclick = () => { cerrarCapa(); if (accion) accion(); };
      $('.fin').append(b);
    });
    const primero = $('.fin button'); if (primero) primero.focus();
  }
  const confirmar = (titulo, texto, hacer) => dialogo(titulo, `<p>${esc(texto)}</p>`, [['Cancelar', 'r'], ['Quitar', 'v', () => intentar(hacer)]]);
  function menu(x, y, items) {
    $('#capa').innerHTML = '<div class="menu"></div>';
    const caja = $('.menu');
    items.forEach(([icono, texto, accion, clase]) => {
      const b = document.createElement('button');
      b.innerHTML = ico(icono) + esc(texto); b.className = clase || '';
      b.onclick = () => { cerrarCapa(); accion(); };
      caja.append(b);
    });
    caja.style.left = Math.max(8, Math.min(x, innerWidth - caja.offsetWidth - 8)) + 'px';
    caja.style.top = Math.max(8, Math.min(y, innerHeight - caja.offsetHeight - 8)) + 'px';
    caja.firstChild.focus();
  }

  // ---- archivos ----
  async function abrirArchivo(f) {
    const seguir = async () => {
      try { cp = CP.abrir(await f.arrayBuffer()); base = null; } catch (e) { return dialogo('No se pudo abrir', `<p>${esc(e.message)}</p>`, [['Aceptar', 'v']]); }
      archivo = f.name; sucio = false; sel = null; sec = 'canales'; buscar = '';
      pintar(); avisar('');
    };
    if (sucio) dialogo('Hay cambios sin guardar', '<p>Si abrís otro archivo se pierden.</p>', [['Cancelar', 'r'], ['Abrir igual', 'v', seguir]]);
    else seguir();
  }
  function guardarArchivo() {
    if (!cp) return;
    const nombre = archivo.replace(/\.opendmr$/i, '').replace(/-MiHandy$/, '') + '-MiHandy.opendmr';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([CP.guardar(cp)]));
    a.download = nombre; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    sucio = false; pintar(); avisar('');
    dialogo('Archivo guardado', `<p>Se guardó como <b>${esc(nombre)}</b> en tu carpeta de descargas.</p><p>El archivo original no se tocó.</p>`, [['Aceptar', 'v']]);
  }

  async function leerRadio() {
    if (!navigator.serial) return dialogo('Hace falta Chrome o Edge', '<p>Este navegador no puede usar el cable. Abrí MiHandy con Google Chrome o Microsoft Edge.</p>', [['Aceptar', 'v']]);
    if (sucio) return dialogo('Hay cambios sin guardar', '<p>Guardalos antes de leer la radio.</p>', [['Aceptar', 'v']]);
    let canal = null, seguir = true;
    try {
      canal = await Radio.abrirPuerto();
      dialogo('Leyendo la radio…', '<p>Dejala prendida y no saques el cable. No se escribe nada.</p><progress id="avance" max="1" value="0" style="width:100%"></progress>', [['Detener', 'r', () => { seguir = false; }]]);
      const bytes = await Radio.leer(canal, (f) => { const p = $('#avance'); if (p) p.value = f; }, () => seguir);
      cp = CP.abrir(bytes);
      base = bytes;  // lo que hay en la radio: contra esto se calculan los cambios
      const h = new Date(), dos = (n) => String(n).padStart(2, '0');
      archivo = `radio-${h.getFullYear()}-${dos(h.getMonth() + 1)}-${dos(h.getDate())}_${dos(h.getHours())}${dos(h.getMinutes())}.opendmr`;
      sucio = false; sel = null; sec = 'canales'; buscar = '';  // todavía no está en el disco
      cerrarCapa(); pintar(); avisar('');
      dialogo('Radio leída', `<p>${CP.canales(cp).length} canales y ${CP.zonas(cp).length} zonas.</p><p>Apretá <b>Guardar</b> para tener una copia. Para cambiar algo en la radio: editá y apretá <b>Escribir en la radio</b>.</p>`, [['Aceptar', 'v']]);
    } catch (e) {
      if (e.name === 'NotFoundError') return;  // no eligió puerto
      cerrarCapa();
      if (seguir) dialogo('No se pudo leer la radio', `<p>${esc(e.message)}</p><p>No se modificó nada. Cerrá otros programas que usen el cable.</p>`, [['Cerrar', 'r'], ['Reintentar', 'p', leerRadio]]);
    } finally {
      if (canal) await canal.cerrar().catch(() => {});
    }
  }

  function bajar(bytes, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes]));
    a.download = nombre; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function escribirRadio() {
    if (!base) return dialogo('Primero leé la radio', '<p>Para escribir, apretá <b>Leer de la radio</b>, hacé los cambios y después <b>Escribir en la radio</b>.</p><p>Un archivo abierto del disco todavía no se puede volcar entero a la radio.</p>', [['Aceptar', 'v']]);
    const nuevo = CP.guardar(cp);
    if (nuevo.every((x, i) => x === base[i])) return dialogo('No hay cambios', '<p>La radio ya está igual.</p>', [['Aceptar', 'v']]);
    dialogo('¿Escribir en la radio?', '<p>Se escriben solo tus cambios. Antes se descarga una copia de cómo está la radio ahora.</p><p><b>No la apagues ni saques el cable.</b> Al terminar, la radio se reinicia sola.</p>', [['Cancelar', 'r'], ['Escribir', 'v', async () => {
      let canal = null;
      try {
        canal = await Radio.abrirPuerto();
        dialogo('Escribiendo en la radio…', '<p>No la apagues ni saques el cable.</p><progress id="avance" max="1" value="0" style="width:100%"></progress>', []);
        const h = new Date().toLocaleString('sv').slice(0, 16).replace(/[: ]/g, '-');  // hora local
        const n = await Radio.escribir(canal, base, nuevo, (b) => bajar(b, `antes-de-escribir-${h}.opendmr`), (f) => { const p = $('#avance'); if (p) p.value = f; });
        base = nuevo; sucio = false; cerrarCapa(); pintar();
        dialogo('✔ Listo', `<p>Se escribieron ${n} bytes y se comprobaron leyéndolos de nuevo. La radio se está reiniciando.</p><p>La copia anterior quedó en Descargas.</p>`, [['Aceptar', 'v']]);
      } catch (e) {
        if (e.name === 'NotFoundError') return cerrarCapa();
        cerrarCapa();
        dialogo('No se completó la escritura', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]);
      } finally {
        if (canal) await canal.cerrar().catch(() => {});
      }
    }]]);
  }

  function planillas() {
    dialogo('Planillas CSV', '<p><b>Importar:</b> elegí una o varias (Contacts, TG_Lists, Channels, Zones). Lo que ya existe con el mismo nombre o número se actualiza; no se borra nada.</p><p><b>Exportar:</b> descarga las cuatro planillas.</p>',
      [['Cancelar', 'r'], ['Exportar', '', () => Object.entries(CSV.exportar(cp)).forEach(([n, t], i) => setTimeout(() => bajar('\uFEFF' + t, n), i * 300))], ['Importar', 'v', () => $('#planillas').click()]]);
  }
  async function importarPlanillas(archivos) {
    try {
      const r = CSV.importar(cp, await Promise.all([...archivos].map((f) => f.text())));
      cp = r.cp; tocar(); sel = null; pintar(); avisar('');
      dialogo('Planillas importadas', `<p>${r.cuenta.canales} canales, ${r.cuenta.zonas} zonas, ${r.cuenta.contactos} contactos y ${r.cuenta.listas} listas TG.</p>`, [['Aceptar', 'v']]);
    } catch (e) { dialogo('No se pudo importar', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]); }
  }

  let registros = null;
  function verDepuracion() {
    return titulo('Depuración', 'Fallas que anotó la radio. Solo se lee', '') + `<div class="f"><div class="card" style="flex:1;padding:12px;display:flex;flex-direction:column;gap:10px">
      <div>${boton('regLeer', 'Bajar registros', 'leer', 'v')} ${registros ? boton('regGuardar', 'Guardar en un archivo', 'guardar') : ''}</div>
      <textarea id="registros" readonly aria-label="Registros" style="flex:1;font:15px monospace;resize:none" placeholder="Conectá la radio y apretá Bajar registros.">${registros === null ? '' : esc(registros || 'No hay fallas anotadas.')}</textarea></div></div>`;
  }
  async function bajarRegistros() {
    let canal = null;
    try {
      canal = await Radio.abrirPuerto();
      dialogo('Bajando registros…', '<progress id="avance" max="1" value="0" style="width:100%"></progress>', []);
      registros = await Radio.registros(canal, (f) => { const p = $('#avance'); if (p) p.value = f; });
      cerrarCapa(); pintar();
    } catch (e) {
      cerrarCapa();
      if (e.name !== 'NotFoundError') dialogo('No se pudieron bajar', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]);
    } finally {
      if (canal) await canal.cerrar().catch(() => {});
    }
  }

  let temaSel = 0;
  const tabla2 = (cabeza, filas) => `<table><thead><tr>${cabeza.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table>`;
  function verMensajes() {
    const caja = (t, l) => `<h3>${t}</h3>${l.length ? tabla2(['Con', 'Mensaje'], l.map((x) => `<tr><td>${esc(x.con)}</td><td>${esc(x.texto)}</td></tr>`).join('')) : '<p>Ninguno.</p>'}`;
    return titulo('Mensajes', 'Frases rápidas para enviar desde la radio', '') + `<div class="f"><div class="card" style="flex:1;padding:12px;overflow:auto"><div class="g frases">${EX.frases(cp).map((t, i) => campo(`Mensaje ${i + 1}`, String(i), t)).join('')}</div></div>
      <div class="card" style="flex:1;padding:12px;overflow:auto">${caja('Recibidos', EX.bandeja(cp, false))}${caja('Enviados', EX.bandeja(cp, true))}</div></div>`;
  }
  function verSatelites() {
    const l = EX.satelites(cp);
    const celda = (s, k, etq) => `<td><input data-k="${s.i}:${k}" value="${esc(s[k])}" aria-label="${etq} de ${esc(s.nombre)}"></td>`;
    const filas = l.map((s) => `<tr>${celda(s, 'nombre', 'Nombre')}${celda(s, 'bajada', 'Bajada')}${celda(s, 'subida', 'Subida')}${celda(s, 'tono', 'Tono')}${celda(s, 'activacion', 'Activación')}${celda(s, 'aprsBajada', 'APRS bajada')}${celda(s, 'aprsSubida', 'APRS subida')}<td>${s.fecha}</td><td><button data-a="quitarSat" data-k="${s.i}" aria-label="Quitar ${esc(s.nombre)}">✕</button></td></tr>`).join('');
    return titulo('Satélites', `${l.length} de 25 · MHz y Hz`, boton('catalogo', 'Catálogo', 'satelites') + boton('pegarTle', 'Pegar TLE', 'abrir') + boton('orbitas', 'Actualizar órbitas', 'leer', 'v')) +
      `<div class="f"><div class="card sats">${l.length ? tabla2(['Nombre', 'Bajada', 'Subida', 'Tono', 'Activa', 'APRS baj.', 'APRS sub.', 'Órbita', ''], filas) : '<p style="padding:12px">Este archivo no tiene satélites.</p>'}</div></div>`;
  }
  function verCatalogo() {
    const hay = new Set(EX.satelites(cp).map((s) => s.nombre.toUpperCase())), marcados = new Set();
    const f = (x) => (x ? x.toFixed(3) : '—');
    const filas = CATALOGO_SAT.satelites.map((e, k) => {
      const [b, s] = e.bajada ? [e.bajada, e.subida] : e.aprsBajada ? [e.aprsBajada, e.aprsSubida] : [e.otraBajada, e.otraSubida];
      const ya = hay.has(e.nombre.toUpperCase());
      return `<tr data-t="${esc((e.nombre + ' ' + e.completo + ' ' + e.tipos.join(' ')).toLowerCase())}"><td><input type="checkbox" data-cat="${k}" ${ya ? 'checked disabled' : ''} aria-label="Elegir ${esc(e.nombre)}"></td><td><b>${esc(e.nombre)}</b>${e.completo !== e.nombre ? `<br><small>${esc(e.completo)}</small>` : ''}</td><td>${e.tipos.join(', ')}</td><td>${f(b)}</td><td>${f(s)}</td><td>${e.tono || ''}</td></tr>`;
    }).join('');
    dialogo(`Catálogo · ${CATALOGO_SAT.satelites.length} satélites`, `<p>Datos del ${CATALOGO_SAT.fecha}. Que figure no asegura que esté encendido. Los ya cargados aparecen tildados.</p>
      <input id="buscaSat" placeholder="Buscar: nombre, Voz FM, SSTV, APRS…" aria-label="Buscar satélite" style="width:100%">
      <div class="catalogo">${tabla2(['', 'Satélite', 'Sirve para', 'Bajada', 'Subida', 'Tono'], filas)}</div><p id="cuenta">Cargados: ${hay.size} de 25</p>`,
    [['Cancelar', 'r'], ['Agregar elegidos', 'v', () => intentar(() => EX.agregarSatelites(cp, [...marcados].map((k) => CATALOGO_SAT.satelites[k])))]]);
    $('.dlg').classList.add('ancho');
    $('#buscaSat').oninput = (ev) => { const q = ev.target.value.toLowerCase(); document.querySelectorAll('.catalogo tbody tr').forEach((tr) => { tr.hidden = !tr.dataset.t.includes(q); }); };
    $('.catalogo').onchange = (ev) => {
      ev.stopPropagation();
      const k = Number(ev.target.dataset.cat);
      if (ev.target.checked) marcados.add(k); else marcados.delete(k);
      $('#cuenta').textContent = `Cargados: ${hay.size} · elegidos: ${marcados.size} · quedan ${25 - hay.size - marcados.size}`;
    };
  }
  function aplicarTles(t) {
    intentar(() => {
      const r = EX.actualizarOrbitas(cp, EX.leerTle(t));
      setTimeout(() => dialogo('Órbitas', `<p>Se actualizaron ${r.n} satélites.</p>${r.faltan.length ? `<p>Sin datos nuevos: ${esc(r.faltan.join(', '))}.</p>` : ''}`, [['Aceptar', 'v']]), 0);
    });
  }
  async function bajarOrbitas() {
    dialogo('Bajando órbitas…', '<p>Desde celestrak.org</p>', []);
    const pedir = async (q) => { const r = await fetch(`https://celestrak.org/NORAD/elements/gp.php?${q}&FORMAT=TLE`, { cache: 'no-store' }); if (!r.ok) throw new Error('celestrak contestó ' + r.status); return r.text(); };
    try {
      let t = await pedir('GROUP=amateur');
      const estan = new Set(EX.leerTle(t).map((x) => x.catalogo));
      for (const s of EX.satelites(cp)) {  // los que no vienen en el grupo, de a uno
        const n = EX.CATALOGO[s.nombre];
        if (n && !estan.has(n)) t += '\n' + await pedir('CATNR=' + n);
      }
      cerrarCapa(); aplicarTles(t);
    } catch (e) { cerrarCapa(); dialogo('No se pudieron bajar', `<p>Revisá internet. ${esc(e.message)}</p>`, [['Cerrar', 'r']]); }
  }
  function pegarTle() {
    dialogo('Pegar TLE', '<p>Nombre y dos líneas por satélite.</p><textarea id="tle" rows="8" style="width:100%;font:13px monospace"></textarea>', [['Cancelar', 'r'], ['Actualizar', 'v', () => aplicarTles($('#tle') ? $('#tle').value : tlePegado)]]);
    $('#tle').oninput = (ev) => { tlePegado = ev.target.value; };
  }
  let tlePegado = '';
  function verTemas() {
    const l = EX.temas(cp);
    if (!l.some((t) => t.id === temaSel)) temaSel = 0;
    const t = l.find((x) => x.id === temaSel), c = t.colores;
    const lista_ = l.map((x) => `<button data-a="elegirTema" data-k="${x.id}" class="${x.id === temaSel ? 'v' : ''}">${esc(x.nombre)}${x.cambiado ? ' (modificado)' : x.propio ? ' (propio)' : ''}</button>`).join('');
    const muestra = `<div class="muestra" style="background:${c[0]};color:${c[6]}"><div style="background:${c[13]};color:${c[14]}">Zona 1 <span style="color:${c[15]}">DMR</span></div><b>Canal 15 DMR</b><span style="color:${c[5]}">438.400</span><span style="color:${c[3]}">Canal en espera</span><div style="background:${c[7]};color:${c[12]}">Seleccionado</div><div style="background:${c[8]};color:${c[11]}">Recibiendo</div><div style="background:${c[9]};color:${c[11]}">Transmitiendo</div></div>`;
    return titulo('Temas', 'Colores de la pantalla de la radio', (t.propio || t.cambiado ? boton('quitarTema', t.propio ? 'Borrar tema' : 'Colores originales', 'quitar') : '') + boton('nuevoTema', 'Crear tema propio', 'mas', 'v')) +
      `<div class="f"><div class="card listaTemas">${lista_}</div><div class="card" style="flex:1;padding:12px;overflow:auto">${t.propio ? `<div class="g">${campo('Nombre', 'nombreTema', t.nombre)}</div>` : ''}<div class="colores">${EX.COLORES.map((n, j) => `<label><input type="color" data-k="${j}" value="${c[j]}"> ${n}</label>`).join('')}</div></div>${muestra}</div>`;
  }

  let mapa = null, zonaVista = null, radioVista = 800, mapasCargados = false;
  function verMapas() {
    const s = MAPAS.sel, z = MAPAS.zonas(), kb = Math.ceil(MAPAS.ocupado() / 1024), max = MAPAS.MAXIMO / 1024;
    const tilde = (k, t) => `<label><input type="checkbox" data-m="${k}" ${s[k] ? 'checked' : ''}> ${t}</label>`;
    const elegir = (k, ops) => `<select data-m="${k}" aria-label="${k === 'km' ? 'Lado del cuadrado' : 'Curvas cada'}">${ops.map(([v, t]) => `<option value="${v}" ${s[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    return titulo('Mapas', `${kb} de ${max} KB ocupados`, boton('mapaLeer', 'Traer del handy', 'leer') + boton('mapaGrabar', 'Grabar en el handy', 'escribir', 'v', z.length ? '' : 'disabled')) +
      `<div class="f mapas"><div class="card"><div class="enc"><input id="lugar" placeholder="Buscar una ciudad o lugar" aria-label="Buscar lugar">${boton('mapaBuscar', 'Buscar', 'mas')}<button data-a="mapaZoom" data-k="1" aria-label="Acercar">+</button><button data-a="mapaZoom" data-k="-1" aria-label="Alejar">−</button></div><canvas id="selector"></canvas></div>
      <div class="card op">Lado ${elegir('km', [[3, '3 km'], [5, '5 km'], [10, '10 km'], [20, '20 km'], [30, '30 km']])}<input data-m="name" maxlength="15" placeholder="Nombre de la zona" value="${esc(s.name)}" aria-label="Nombre de la zona">
        ${tilde('roads', 'Calles')}${tilde('water', 'Agua')}${tilde('rail', 'Vías')}${tilde('contours', 'Curvas de nivel')}${elegir('step', [[10, 'cada 10 m'], [20, 'cada 20 m'], [50, 'cada 50 m'], [100, 'cada 100 m']])}${boton('mapaPreparar', 'Preparar esta zona', 'leer', 'v')}<p id="estadoMapa"></p></div>
      <div class="card op"><b>Zonas preparadas</b>${z.map((x) => `<div><button data-a="mapaVer" data-k="${x.id}">${esc(x.name)} · ${Math.ceil(x.data.length / 1024)} KB</button> <button data-a="mapaQuitar" data-k="${x.id}" aria-label="Quitar ${esc(x.name)}">✕</button></div>`).join('') || '<p>Ninguna.</p>'}
        <canvas id="comoSeVe" width="240" height="200"></canvas></div></div>`;
  }
  function armarMapas() {
    if (!mapasCargados) { mapasCargados = true; MAPAS.cargar().then((z) => { if (z.length && sec === 'mapas') pintar(); }); }
    mapa = MAPAS.elegir($('#selector'));
    const zonas = MAPAS.zonas();
    MAPAS.dibujar($('#comoSeVe'), zonas.find((x) => x.id === zonaVista) || zonas.at(-1), radioVista);
    $('main .mapas').onchange = (ev) => {
      const k = ev.target.dataset.m;
      if (!k) return;
      ev.stopPropagation();
      MAPAS.sel[k] = ev.target.type === 'checkbox' ? ev.target.checked : k === 'name' ? ev.target.value : Number(ev.target.value);
      if (k === 'km') mapa.draw();
    };
    $('#lugar').onkeydown = (ev) => { if (ev.key === 'Enter') buscarLugar(); };
  }
  async function buscarLugar() {
    try { await MAPAS.buscar($('#lugar').value); mapa.draw(); } catch (e) { avisar(e.message); }
  }
  async function prepararMapa() {
    const nombre = document.querySelector('[data-m=name]');
    MAPAS.sel.name = nombre.value;
    dialogo('Preparando la zona…', '<p id="estadoMapa2">Puede tardar un par de minutos.</p>', []);
    try {
      const z = await MAPAS.preparar((t) => { const p = $('#estadoMapa2'); if (p) p.textContent = t; });
      zonaVista = z.id; cerrarCapa(); pintar();
    } catch (e) { cerrarCapa(); dialogo('No se pudo preparar', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]); }
  }
  async function conRadio(texto, hacer) {
    let canal = null;
    try {
      canal = await Radio.abrirPuerto();
      dialogo(texto, '<p>No apagues el handy ni saques el cable.</p><progress id="avance" max="1" style="width:100%"></progress>', []);
      await hacer(canal);
    } catch (e) {
      cerrarCapa();
      if (e.name !== 'NotFoundError') dialogo('No se pudo completar', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]);
    } finally {
      if (canal) await canal.cerrar().catch(() => {});
    }
  }
  const igual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  async function traerMapas(canal) {
    const leidas = await Radio.leerMapas(canal);
    let n = 0;
    for (const d of leidas) if (!MAPAS.zonas().some((z) => igual(z.data, d))) await MAPAS.guardar(MAPAS.deDatos(d, n++));
    pintar(); cerrarCapa();
    dialogo('Mapas del handy', `<p>El handy tiene ${leidas.length} zonas. Se sumaron ${n} a la lista.</p>`, [['Aceptar', 'v']]);
  }
  async function revisarMapas(canal) {
    await MAPAS.cargar();
    const hay = (await Radio.leerMapas(canal)).map((d, i) => MAPAS.deDatos(d, i));
    const lista_ = (z) => z.map((x) => esc(x.name)).join(', ') || 'ninguna';
    const perdidas = hay.filter((h) => !MAPAS.zonas().some((z) => igual(z.data, h.data)));
    cerrarCapa();
    dialogo('¿Grabar los mapas?', `<p>En el handy hay: <b>${lista_(hay)}</b>.</p><p>Van a quedar: <b>${lista_(MAPAS.zonas())}</b>.</p>${perdidas.length ? `<p><b>Se borran del handy:</b> ${lista_(perdidas)}. Para conservarlas, cancelá y usá «Traer del handy».</p>` : ''}<p>Puede tardar varios minutos.</p>`,
      [['Cancelar', 'r'], ['Grabar', 'v', () => setTimeout(() => conRadio('Grabando mapas…', async (c) => {
        await Radio.escribirMapas(c, MAPAS.zonas().map((z) => z.data), (f) => { const p = $('#avance'); if (p) p.value = f; });
        cerrarCapa();
        dialogo('✔ Mapas grabados', '<p>Se comprobaron leyéndolos de nuevo.</p>', [['Aceptar', 'v']]);
      }), 0)]]);
  }

  let prefijos = '722', filasIds = null, listaIds = [], errorIds = '';
  function filtrarIds() {
    try { listaIds = filasIds ? IDS.elegir(filasIds, prefijos) : []; errorIds = listaIds.length > IDS.MAXIMO ? `Son demasiados: entran ${IDS.MAXIMO}. Usá menos prefijos.` : ''; } catch (e) { listaIds = []; errorIds = e.message; }
    pintar();
  }
  async function abrirIds(f) { filasIds = CSV.leerCsv(await f.text()); filtrarIds(); }
  async function grabarMundial(canal) {
    await new Promise((ok) => setTimeout(ok, 100));  // que se vea el cartel antes de armar
    const base = MUNDIAL.armar(filasIds);
    $('.dlg h3, .dlg b') && ($('.dlg').firstElementChild.textContent = 'Grabando la lista mundial…');
    const desde = Date.now();
    await Radio.escribirMundial(canal, base, MUNDIAL.crc32, (f) => { const p = $('#avance'); if (p) p.value = f; });
    cerrarCapa();
    dialogo('✔ Lista mundial grabada', `<p>${base.personas} personas en ${Math.round((Date.now() - desde) / 60000)} min, comprobadas sector por sector. El handy se está reiniciando.</p>`, [['Aceptar', 'v']]);
  }
  function verIds() {
    return titulo('IDs DMR', 'Para ver indicativo y nombre de quien habla', '') + `<div class="f"><div class="card" style="width:460px;padding:14px;display:flex;flex-direction:column;gap:12px;align-items:flex-start;overflow:auto">
      <div>1. ${boton('idsBajar', 'Descargar user.csv', 'leer')}</div><div>2. ${boton('idsElegir', 'Elegir el archivo', 'abrir')}</div>
      <label>3. Países (prefijos): <input id="idsPrefijos" value="${esc(prefijos)}" style="width:150px"></label><small>722 Argentina, 730 Chile, 748 Uruguay, 724 Brasil.</small>
      <p>${errorIds ? esc(errorIds) : filasIds ? `<b>${listaIds.length}</b> personas elegidas.` : 'Todavía no elegiste el archivo.'}</p>
      <div>4. ${boton('idsGrabar', 'Grabar en el handy', 'escribir', 'v', listaIds.length && !errorIds ? '' : 'disabled')}</div><small>Reemplaza la lista por países que tenga el handy. No cambia canales ni ajustes.</small>
      <hr style="width:100%"><b>O todo el mundo, con ciudad y país</b><div>${boton('idsMundial', 'Grabar la lista mundial', 'escribir', 'v', filasIds ? '' : 'disabled')}</div>
      <small>Usa el mismo archivo. Si está grabada, el handy la usa en lugar de la de países.</small><div>${boton('idsQuitarMundial', 'Quitar la mundial del handy', 'quitar')}</div></div>
      <div class="card col">${tabla(['ID', 'Indicativo y nombre'], listaIds.slice(0, 200).map((x) => `<tr><td>${x.id}</td><td>${esc(x.texto)}</td></tr>`))}</div></div>`;
  }
  async function grabarIds(canal) {
    const bytes = IDS.armar(listaIds), otra = await Radio.hayBaseNueva(canal);
    await Radio.escribirDatos(canal, IDS.BASE, bytes, (f) => { const p = $('#avance'); if (p) p.value = f; });
    cerrarCapa();
    dialogo('✔ IDs grabados', `<p>${listaIds.length} personas, comprobadas leyéndolas de nuevo.</p>${otra ? '<p><b>Atención:</b> el handy tiene además la lista mundial, que tiene prioridad. Para usar esta, apretá «Quitar la mundial del handy».</p>' : ''}`, [['Aceptar', 'v']]);
  }

  let idiomas = null;
  async function instalarIdioma(canal, doc) {
    await Radio.ponerIdioma(canal, IDIOMAS.armar(doc), doc.code, (f) => { const p = $('#avance'); if (p) p.value = f; });
    idiomas = await Radio.leerIdiomas(canal);
    pintar(); cerrarCapa();
    dialogo('✔ Idioma instalado', `<p><b>${esc(doc.name)}</b> quedó en el handy.</p><p>Para activarlo, en el handy: <b>Menú → Options → Language</b> y elegí <b>${esc(doc.name)}</b>.</p>`, [['Aceptar', 'v']]);
  }
  function verIdiomas() {
    const lista_ = idiomas === null ? '<p>Apretá «Ver los del handy».</p>' : idiomas.filter(Boolean).map((x) => `<div>${esc(x.nombre)} (${esc(x.codigo)}) <button data-a="idiomaQuitar" data-k="${x.casillero}" aria-label="Quitar ${esc(x.nombre)}">✕</button></div>`).join('') || '<p>Solo inglés.</p>';
    return titulo('Idiomas', 'El inglés viene siempre en el firmware', '') + `<div class="f"><div class="card" style="width:460px;padding:14px;display:flex;flex-direction:column;gap:12px;align-items:flex-start">
      ${boton('idiomaEs', 'Instalar español', 'escribir', 'v')}${boton('idiomaOtro', 'Instalar otro (archivo .json)', 'abrir')}<hr style="width:100%">${boton('idiomaVer', 'Ver los del handy', 'leer')}${lista_}</div></div>`;
  }

  // ---- piezas ----
  const boton = (accion, texto, icono, clase = '', extra = '') => `<button data-a="${accion}" class="${clase}" ${extra}>${ico(icono)}${texto}</button>`;
  const fila = (id, celdas) => `<tr tabindex="0" data-id="${id}" class="${id === sel ? 'on' : ''}">${celdas.map((c) => `<td>${c}</td>`).join('')}<td><button data-a="mas" aria-label="Más opciones">⋯</button></td></tr>`;
  const tabla = (titulos, filas) => `<table><thead><tr>${titulos.map((t) => `<th>${t}</th>`).join('')}<th></th></tr></thead><tbody>${filas.join('')}</tbody></table>`;
  const titulo = (t, cuenta, extra) => `<div class="t"><h2>${t}</h2><small>${cuenta}</small><span class="sp"></span>${extra}</div>`;
  const lupa = () => `<input id="buscar" type="search" placeholder="Buscar" value="${esc(buscar)}">`;
  const plano = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const coincide = (s) => plano(s).includes(plano(buscar));
  const opciones = (lista, v) => lista.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const campo = (etq, k, v) => `<label for="c-${k}">${etq}</label><input id="c-${k}" data-k="${k}" value="${esc(v)}">`;
  const lista = (etq, k, v, ops) => `<label for="c-${k}">${etq}</label><select id="c-${k}" data-k="${k}">${opciones(ops, v)}</select>`;
  const marca = (etq, k, v) => `<label for="c-${k}">${etq}</label><input type="checkbox" id="c-${k}" data-k="${k}" ${v ? 'checked' : ''}>`;
  const TIPOS = ['Grupo', 'Privado', 'Todos'];

  // ---- secciones ----
  function verCanales() {
    const contactos = CP.contactos(cp), grupos = CP.grupos(cp);
    const nom = (l, i) => (l.find((x) => x.i === i) || {}).nombre || '—';
    const todos = CP.canales(cp).map((n) => CP.canal(cp, n));
    const vistos = todos.filter((c) => coincide(c.nombre));
    if (!todos.some((c) => c.n === sel)) sel = todos.length ? todos[0].n : null;
    const c = todos.find((x) => x.n === sel);
    const filas = vistos.map((c) => fila(c.n, [c.n, esc(c.nombre), `<span class="tag">${c.modo}</span>`, c.rx.toFixed(4), c.soloRx ? 'solo Rx' : c.tx.toFixed(4),
      c.modo === 'DMR' ? 'CC ' + c.color : esc(c.tonoTx || '—'), c.modo === 'DMR' ? esc(nom(contactos, c.contacto)) : '—']));
    let ficha = '<p>Todavía no hay canales. Apretá «Añadir».</p>';
    if (c) ficha = `<h3>Canal ${c.n}</h3><div class="g">${campo('Nombre', 'nombre', c.nombre)}${datosCanal(c, contactos, grupos)}</div>`;
    return titulo('Canales', `${todos.length} de 1024`, lupa() + boton('nuevo', 'Añadir', 'mas', 'v'))
      + `<div class="f"><div class="card" style="flex:1">${tabla(['N.º', 'Nombre', 'Modo', 'Rx MHz', 'Tx MHz', 'Tono/CC', 'Contacto'], filas)}</div><div class="card lado">${ficha}</div></div>`;
  }
  function datosCanal(c, contactos, grupos, p = '') {  // p: prefijo del VFO (A: o B:)
      const dmr = c.modo === 'DMR', fm = c.modo === 'FM';
      const campo_ = (e, k, v) => campo(e, p + k, v), lista_ = (e, k, v, o) => lista(e, p + k, v, o), marca_ = (e, k, v) => marca(e, p + k, v);
      return `${lista_('Modo', 'modo', c.modo, CP.MODOS.map((m) => [m, m]))}
        ${campo_('Recibe (MHz)', 'rx', c.rx.toFixed(5))}${campo_('Transmite (MHz)', 'tx', c.tx.toFixed(5))}${marca_('Solo recibir', 'soloRx', c.soloRx)}
        ${lista_('Potencia', 'potencia', c.potencia, CP.POTENCIAS.map((p, i) => [i, p]))}
        ${fm ? campo_('Subtono Rx', 'tonoRx', c.tonoRx) + campo_('Subtono Tx', 'tonoTx', c.tonoTx) + lista_('Ancho', 'ancho', c.ancho, [[12.5, '12,5 kHz'], [25, '25 kHz']]) : ''}
        ${dmr ? lista_('Código de color', 'color', c.color, Array.from({ length: 16 }, (_, i) => [i, i])) + lista_('Ranura (TS)', 'ranura', c.ranura, [[1, 'TS 1'], [2, 'TS 2']])
          + lista_('Contacto', 'contacto', c.contacto, [[0, 'Ninguno'], ...contactos.map((x) => [x.i, x.nombre])]) + lista_('Lista TG', 'grupo', c.grupo, [[0, 'Ninguna'], ...grupos.map((x) => [x.i, x.nombre])]) : ''}`;
  }
  function verVfo() {
    const contactos = CP.contactos(cp), grupos = CP.grupos(cp);
    const ficha = (letra, n) => `<div class="card" style="flex:1;padding:12px"><h3>VFO ${letra}</h3><div class="g">${datosCanal(CP.canal(cp, n), contactos, grupos, letra + ':')}</div></div>`;
    return titulo('VFO', 'Las dos frecuencias libres de la radio', '') + `<div class="f">${ficha('A', CP.VFO_A)}${ficha('B', CP.VFO_B)}</div>`;
  }
  function verGeneral() {
    const g = CP.general(cp);
    return titulo('General', 'Quién sos', '') + `<div class="f"><div class="card" style="width:460px;padding:12px"><div class="g">${campo('Indicativo', 'indicativo', g.indicativo)}${campo('ID DMR', 'idDmr', g.idDmr)}</div></div>${tarjetaImagen()}</div>`;
  }
  function verAjustes() {
    const v = AJ.ajustes(cp);
    if (!v) return titulo('Ajustes de radio', '', '') + '<div class="card" style="padding:12px">Este archivo no tiene ajustes de radio. Leé la radio para verlos.</div>';
    const control = ([k, etq, , pos, ops]) => (typeof pos !== 'number' ? marca(etq, k, v[k]) : Array.isArray(ops[0])
      ? lista(etq, k, v[k], ops.some((o) => o[0] === v[k]) ? ops : [[v[k], 'Valor ' + v[k]], ...ops]) : campo(etq, k, v[k]));
    const grupos = [...new Set(AJ.CAMPOS.map((c) => c[2]))];
    return titulo('Ajustes de radio', 'Se guardan en el archivo', '') + `<div class="f ajustes">${grupos.map((g) => `<div class="card"><h3>${g}</h3><div class="g">${AJ.CAMPOS.filter((c) => c[2] === g).map(control).join('')}</div></div>`).join('')}</div>`;
  }
  function verEscaneo() {
    const l = AJ.saltos(cp);
    return titulo('Escaneo', `${l.length} de 32 frecuencias`, '') + `<div class="f"><div class="card" style="width:460px;padding:12px"><h3>El escaneo de VFO saltea</h3><div class="enc"><input id="salto" placeholder="Frecuencia en MHz" aria-label="Frecuencia en MHz">${boton('saltoMas', 'Añadir', 'mas', 'v')}</div>
      <table><tbody>${l.map((f, i) => `<tr><td>${f.toFixed(5)} MHz</td><td style="text-align:right"><button data-a="saltoMenos" data-k="${i}" aria-label="Quitar">✕</button></td></tr>`).join('') || '<tr><td>Ninguna.</td></tr>'}</tbody></table></div></div>`;
  }
  function tarjetaImagen() {
    return `<div class="card" style="width:460px;padding:12px"><h3>Imagen de inicio</h3><div class="imagen"><canvas id="vista" width="240" height="320"></canvas><div>${boton('fotoElegir', 'Elegir imagen', 'abrir')}${AJ.imagen(cp) ? boton('fotoQuitar', 'Quitar imagen', 'quitar') : '<p>No hay imagen.</p>'}
      <label><input type="checkbox" id="rellenar" ${rellenar ? 'checked' : ''}> Rellenar (recorta bordes)</label><p>Se convierte a 240 × 320 y 16 colores.</p></div></div></div>`;
  }
  function dibujarImagen() {
    const lienzo = $('#vista'), d = lienzo && AJ.imagen(cp);
    if (d) lienzo.getContext('2d').putImageData(new ImageData(Imagen.aRgba(d), 240, 320), 0, 0);
  }
  async function elegirImagen(f) {
    try {
      const foto = await createImageBitmap(f);
      const lienzo = document.createElement('canvas');
      lienzo.width = 240; lienzo.height = 320;
      const x = lienzo.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(0, 0, 240, 320);
      const escala = (rellenar ? Math.max : Math.min)(240 / foto.width, 320 / foto.height);
      const an = foto.width * escala, al = foto.height * escala;
      x.imageSmoothingQuality = 'high';
      x.drawImage(foto, (240 - an) / 2, (320 - al) / 2, an, al);
      intentar(() => AJ.ponerImagen(cp, Imagen.convertir(x.getImageData(0, 0, 240, 320).data)));
    } catch (e) { avisar('No pude abrir esa imagen.'); }
  }

  function verAprs() {
    const todos = CP.aprs(cp);
    if (!todos.some((c) => c.i === sel)) sel = todos.length ? todos[0].i : null;
    const c = todos.find((x) => x.i === sel);
    const num = Array.from({ length: 16 }, (_, i) => [i, i]);
    const ficha = c ? `<h3>${esc(c.nombre)}</h3><div class="g">${campo('Nombre', 'nombre', c.nombre)}${lista('SSID', 'ssid', c.ssid, num)}${campo('Vía 1', 'via1', c.via1)}${lista('SSID vía 1', 'ssid1', c.ssid1, num)}${campo('Vía 2', 'via2', c.via2)}${lista('SSID vía 2', 'ssid2', c.ssid2, num)}${campo('Comentario', 'comentario', c.comentario)}</div>`
      : '<p>Este archivo no tiene configuraciones APRS. Todavía no se pueden crear desde cero.</p>';
    return titulo('APRS', `${todos.length} de 8`, '') + `<div class="f"><div class="card" style="flex:1">${tabla(['N.º', 'Nombre', 'SSID', 'Vía', 'Comentario'], todos.map((c) => fila(c.i, [c.i, esc(c.nombre), c.ssid, esc(c.via1 ? c.via1 + '-' + c.ssid1 : '—'), esc(c.comentario)])))}</div><div class="card lado">${ficha}</div></div>`;
  }
  function verContactos() {
    const todos = CP.contactos(cp);
    if (!todos.some((c) => c.i === sel)) sel = todos.length ? todos[0].i : null;
    const c = todos.find((x) => x.i === sel);
    const filas = todos.filter((c) => coincide(c.nombre) || String(c.id).includes(buscar))
      .map((c) => fila(c.i, [c.i, esc(c.nombre), c.id, TIPOS[c.tipo], c.ranura ? 'TS ' + c.ranura : '—']));
    const ficha = c ? `<h3>Contacto ${c.i}</h3><div class="g">${campo('Nombre', 'nombre', c.nombre)}${campo('ID DMR', 'id', c.id)}${lista('Tipo', 'tipo', c.tipo, TIPOS.map((t, i) => [i, t]))}${lista('Fijar ranura', 'ranura', c.ranura, [[0, 'No'], [1, 'TS 1'], [2, 'TS 2']])}</div>` : '<p>Todavía no hay contactos.</p>';
    return titulo('Contactos', `${todos.length} contactos`, lupa() + boton('nuevo', 'Añadir', 'mas', 'v'))
      + `<div class="f"><div class="card" style="flex:1">${tabla(['N.º', 'Nombre', 'ID', 'Tipo', 'Ranura'], filas)}</div><div class="card lado">${ficha}</div></div>`;
  }
  function verConjunto(t, todos, disponibles, clave, maximo) {  // zonas y listas TG: nombre + miembros ordenados
    if (!todos.some((z) => z.i === sel)) sel = todos.length ? todos[0].i : null;
    const z = todos.find((x) => x.i === sel);
    const nombreDe = new Map(disponibles.map((d) => [d.id, d.nombre]));
    const filas = todos.map((z) => fila(z.i, [esc(z.nombre), z[clave].length]));
    let medio = '<div class="card" style="flex:2;padding:12px">Apretá «Añadir» para crear la primera.</div>';
    if (z) {
      const dentro = z[clave].map((id, k) => `<tr><td>${esc(nombreDe.get(id) || '¿' + id + '?')}</td><td style="text-align:right"><button data-a="arriba" data-k="${k}" aria-label="Subir">${ico('subir')}</button> <button data-a="abajo" data-k="${k}" aria-label="Bajar">${ico('bajar')}</button> <button data-a="sacar" data-k="${k}" aria-label="Sacar">✕</button></td></tr>`);
      const fuera = disponibles.filter((d) => !z[clave].includes(d.id) && coincide(d.nombre))
        .map((d) => `<tr><td>${esc(d.nombre)}</td><td style="text-align:right"><button data-a="poner" data-k="${d.id}" aria-label="Agregar" ${z[clave].length >= maximo ? 'disabled' : ''}>＋</button></td></tr>`);
      medio = `<div class="card" style="flex:1"><div class="enc"><input id="c-nombre" data-k="nombre" value="${esc(z.nombre)}" aria-label="Nombre"><small>${z[clave].length}/${maximo}</small></div><table><tbody>${dentro.join('')}</tbody></table></div>
        <div class="card" style="flex:1"><div class="enc">${lupa()}</div><table><thead><tr><th>Para agregar</th><th></th></tr></thead><tbody>${fuera.join('')}</tbody></table></div>`;
    }
    return titulo(t, `${todos.length}` + (t === 'Zonas' ? ` · hasta ${maximo} canales cada una` : ''), (t === 'Zonas' && maximo === 16 ? boton('ampliar', 'Ampliar a 80 canales', 'mas') : '') + boton('nuevo', 'Añadir', 'mas', 'v')) + `<div class="f"><div class="card col">${tabla(['Nombre', clave === 'canales' ? 'Canales' : 'Contactos'], filas)}</div>${medio}</div>`;
  }
  const conjunto = () => (sec === 'zonas'
    ? { todos: CP.zonas(cp), clave: 'canales', poner: CP.ponerZona, agregar: CP.agregarZona, quitar: CP.quitarZona, max: cp.porZona, palabra: 'zona', disp: () => CP.canales(cp).map((n) => ({ id: n, nombre: CP.canal(cp, n).nombre })) }
    : { todos: CP.grupos(cp), clave: 'contactos', poner: CP.ponerGrupo, agregar: CP.agregarGrupo, quitar: CP.quitarGrupo, max: 32, palabra: 'lista', disp: () => CP.contactos(cp).map((c) => ({ id: c.i, nombre: c.nombre })) });

  // ---- acciones de una fila ----
  function nuevo() {
    buscar = '';
    intentar(() => {
      if (sec === 'canales') sel = CP.agregarCanal(cp);
      else if (sec === 'contactos') sel = CP.agregarContacto(cp);
      else sel = conjunto().agregar(cp, sec === 'zonas' ? 'Zona nueva' : 'Lista nueva');
    });
  }
  function duplicar() {
    if (sec === 'canales') intentar(() => { sel = CP.agregarCanal(cp, sel); });
    if (sec === 'aprs') intentar(() => { sel = CP.duplicarAprs(cp, sel); });
  }
  function quitar() {
    if (sel === null) return;
    const id = sel;
    if (sec === 'canales') confirmar('¿Quitar el canal?', `${CP.canal(cp, id).nombre}: también sale de las zonas.`, () => CP.quitarCanal(cp, id));
    else if (sec === 'contactos') confirmar('¿Quitar el contacto?', 'También sale de las listas TG y de los canales que lo usan.', () => CP.quitarContacto(cp, id));
    else { const c = conjunto(); confirmar(`¿Quitar la ${c.palabra}?`, c.todos.find((z) => z.i === id).nombre, () => c.quitar(cp, id)); }
  }
  function menuFila(x, y) {
    if (['vfo', 'general', 'ajustes', 'escaneo', 'depuracion', 'mensajes', 'satelites', 'temas', 'mapas', 'ids', 'idiomas'].includes(sec)) return;
    if (sec === 'aprs') return sel === null ? undefined : menu(x, y, [['duplicar', 'Duplicar', duplicar]]);
    const items = [['mas', 'Añadir', nuevo]];
    if (sec === 'canales' && sel !== null) items.push(['duplicar', 'Duplicar', duplicar]);
    if (sel !== null) items.push(['quitar', 'Quitar', quitar, 'q']);
    menu(x, y, items);
  }

  // ---- pantalla ----
  function pintar() {
    const activo = document.activeElement && document.activeElement.id;
    const desplazado = [...document.querySelectorAll('main .card')].map((c) => c.scrollTop);
    $('header').innerHTML = `${LOGO}<b>MiHandy</b>${boton('leer', 'Leer de la radio', 'leer')}${boton('csv', 'CSV', 'csv', '', cp ? '' : 'disabled')}${boton('escribir', 'Escribir en la radio', 'escribir', '', cp ? '' : 'disabled')}${boton('abrir', 'Abrir', 'abrir', cp ? '' : 'p')}${boton('guardar', 'Guardar', 'guardar', cp ? 'p' : '', cp ? '' : 'disabled')}<span class="sp"></span>${boton('ayuda', 'Ayuda', 'ayuda')}`;
    $('nav').innerHTML = MENU.map(([g, l]) => `<h4>${g}</h4>` + l.map(([k, t]) => `<button data-sec="${k}" class="${k === sec ? 'on' : ''}" ${cp ? '' : 'disabled'}>${ico(k)}${t}</button>`).join('')).join('');
    if (!cp) $('main').innerHTML = `<div class="card centro"><h2>Bienvenido a MiHandy</h2><p>Leé tu radio, o abrí un archivo (.opendmr) o soltalo acá.</p>${boton('leer', 'Leer de la radio', 'leer')}${boton('abrir', 'Abrir archivo', 'abrir', 'p')}<p>Esta versión de prueba lee la radio y escribe tus cambios.</p></div>`;
    else if (sec === 'canales') $('main').innerHTML = verCanales();
    else if (sec === 'contactos') $('main').innerHTML = verContactos();
    else if (sec === 'vfo') $('main').innerHTML = verVfo();
    else if (sec === 'aprs') $('main').innerHTML = verAprs();
    else if (sec === 'general') { $('main').innerHTML = verGeneral(); dibujarImagen(); }
    else if (sec === 'ajustes') $('main').innerHTML = verAjustes();
    else if (sec === 'escaneo') $('main').innerHTML = verEscaneo();
    else if (sec === 'depuracion') $('main').innerHTML = verDepuracion();
    else if (sec === 'mensajes') $('main').innerHTML = verMensajes();
    else if (sec === 'satelites') $('main').innerHTML = verSatelites();
    else if (sec === 'temas') $('main').innerHTML = verTemas();
    else if (sec === 'mapas') { $('main').innerHTML = verMapas(); armarMapas(); }
    else if (sec === 'ids') $('main').innerHTML = verIds();
    else if (sec === 'idiomas') $('main').innerHTML = verIdiomas();
    else { const c = conjunto(); $('main').innerHTML = verConjunto(sec === 'zonas' ? 'Zonas' : 'Listas TG', c.todos, c.disp(), c.clave, c.max); }
    $('footer').innerHTML = `<span>${cp ? esc(archivo) + (sucio ? ' · hay cambios sin guardar' : ' · sin cambios') : 'Sin archivo abierto'}</span><span id="aviso" role="alert"></span><span class="sp"></span><span>Versión ${VERSION} de prueba</span>`;
    document.querySelectorAll('main .card').forEach((c, i) => { c.scrollTop = desplazado[i] || 0; });
    const e = activo && document.getElementById(activo);
    if (e) { e.focus(); if (activo === 'buscar') e.setSelectionRange(e.value.length, e.value.length); }
  }

  document.addEventListener('click', (ev) => {
    cerrarCapa();
    const b = ev.target.closest('button'), tr = ev.target.closest('tr[data-id]');
    if (b && b.dataset.sec) { sec = b.dataset.sec; sel = null; buscar = ''; return pintar(); }
    if (tr) sel = Number(tr.dataset.id);
    const a = b && b.dataset.a;
    if (!a) return tr ? pintar() : undefined;
    const k = Number(b.dataset.k);
    if (a === 'leer') leerRadio();
    else if (a === 'escribir') escribirRadio();
    else if (a === 'csv') planillas();
    else if (a === 'orbitas') bajarOrbitas();
    else if (a === 'mapaPreparar') prepararMapa();
    else if (a === 'idiomaEs') conRadio('Instalando español…', (c) => instalarIdioma(c, IDIOMA_ES));
    else if (a === 'idiomaOtro') $('#archivoIdioma').click();
    else if (a === 'idiomaVer') conRadio('Leyendo idiomas…', async (c) => { idiomas = await Radio.leerIdiomas(c); cerrarCapa(); pintar(); });
    else if (a === 'idiomaQuitar') conRadio('Quitando…', async (c) => { await Radio.quitarIdioma(c, Number(k)); idiomas = await Radio.leerIdiomas(c); cerrarCapa(); pintar(); });
    else if (a === 'idsBajar') window.open('https://radioid.net/static/user.csv', '_blank', 'noopener');
    else if (a === 'idsElegir') $('#listaIds').click();
    else if (a === 'idsGrabar') conRadio('Grabando IDs…', grabarIds);
    else if (a === 'idsMundial') dialogo('¿Grabar la lista mundial?', `<p>Son ${filasIds.length - 1} registros. Tarda unos <b>7 minutos</b>.</p><p>No apagues el handy ni saques el cable. Al terminar se reinicia solo. Si se corta, volvé a grabar: sigue desde donde quedó.</p>`, [['Cancelar', 'r'], ['Grabar', 'v', () => setTimeout(() => conRadio('Preparando la lista (unos segundos)…', grabarMundial), 0)]]);
    else if (a === 'idsQuitarMundial') conRadio('Quitando la lista mundial…', async (c) => { await Radio.quitarMundial(c, MUNDIAL.crc32); cerrarCapa(); dialogo('Listo', '<p>Se quitó la lista mundial. El handy usa la lista por países.</p>', [['Aceptar', 'v']]); });
    else if (a === 'mapaBuscar') buscarLugar();
    else if (a === 'mapaZoom') mapa.zoom(Number(k));
    else if (a === 'mapaVer') { const z = MAPAS.zonas().find((x) => x.id === Number(k)); Object.assign(MAPAS.sel, { lat: z.lat, lon: z.lon }); zonaVista = z.id; pintar(); }
    else if (a === 'mapaQuitar') MAPAS.quitar(Number(k)).then(pintar);
    else if (a === 'mapaLeer') conRadio('Leyendo mapas…', traerMapas);
    else if (a === 'mapaGrabar') conRadio('Mirando el handy…', revisarMapas);
    else if (a === 'catalogo') verCatalogo();
    else if (a === 'pegarTle') pegarTle();
    else if (a === 'quitarSat') dialogo('Quitar satélite', '<p>¿Quitar este satélite del archivo?</p>', [['Cancelar', 'r'], ['Quitar', 'v', () => intentar(() => EX.quitarSatelite(cp, Number(k)))]]);
    else if (a === 'elegirTema') { temaSel = Number(k); pintar(); }
    else if (a === 'nuevoTema') intentar(() => { temaSel = EX.nuevoTema(cp, temaSel); });
    else if (a === 'quitarTema') intentar(() => { EX.quitarTema(cp, temaSel); if (temaSel >= 0x40) temaSel = 0; });
    else if (a === 'ampliar') dialogo('80 canales por zona', '<p>Se reacomodan las zonas en el archivo. Los canales y su orden no cambian. El firmware ya lo admite.</p><p>Después apretá <b>Escribir en la radio</b>.</p>', [['Cancelar', 'r'], ['Ampliar', 'v', () => intentar(() => CP.ampliarZonas(cp))]]);
    else if (a === 'regLeer') bajarRegistros();
    else if (a === 'regGuardar') bajar(registros, 'registros-radio.txt');
    else if (a === 'abrir') $('#archivo').click();
    else if (a === 'guardar') guardarArchivo();
    else if (a === 'ayuda') dialogo('Ayuda · MiHandy ' + VERSION, '<p>1. <b>Leer de la radio</b> (prendida, con el cable) o <b>Abrir</b> un archivo .opendmr (Ctrl+O).</p><p>2. Elegí una fila y cambiá los datos a la derecha. Clic derecho: más opciones.</p><p>3. <b>Guardar</b> (Ctrl+S): crea un archivo nuevo; el original no se toca.</p><p>4. <b>Escribir en la radio</b>: manda solo lo que cambiaste desde que la leíste, con copia previa.</p><p><b>CSV:</b> importa o exporta planillas. <b>General:</b> imagen de inicio. <b>Ajustes de radio:</b> pantalla, sonido, radio y energía. <b>Escaneo:</b> frecuencias a saltear. <b>Depuración:</b> fallas anotadas por la radio. <b>Mensajes:</b> frases rápidas. <b>Satélites:</b> frecuencias y órbitas (internet). <b>Temas:</b> colores de la pantalla. <b>Idiomas:</b> instalá el español y elegilo en el menú del handy. <b>IDs DMR:</b> descargá user.csv de radioid.net, elegilo, filtrá por país y grabá. <b>Mapas:</b> arrastrá hasta tu zona, «Preparar» y «Grabar en el handy» (se consultan OpenStreetMap, Esri y Amazon).</p><p><b>Desarrolla:</b> Pablo Martínez<br>Esta app fue creada con la ayuda de Claude (Anthropic).</p><p>No es un producto oficial de Baofeng ni de OpenDMR.</p>', [['Aceptar', 'v']]);
    else if (a === 'nuevo') nuevo();
    else if (a === 'fotoElegir') $('#foto').click();
    else if (a === 'fotoQuitar') intentar(() => AJ.quitarImagen(cp));
    else if (a === 'saltoMas') intentar(() => AJ.agregarSalto(cp, $('#salto').value));
    else if (a === 'saltoMenos') intentar(() => AJ.quitarSalto(cp, k));
    else if (a === 'mas') { const r = b.getBoundingClientRect(); pintar(); menuFila(r.left, r.bottom); }
    else {
      const c = conjunto(), l = c.todos.find((z) => z.i === sel)[c.clave].slice();
      if (a === 'poner') l.push(k);
      if (a === 'sacar') l.splice(k, 1);
      if (a === 'arriba' && k > 0) l.splice(k - 1, 0, ...l.splice(k, 1));
      if (a === 'abajo') l.splice(k + 1, 0, ...l.splice(k, 1));
      intentar(() => c.poner(cp, sel, { [c.clave]: l }));
    }
  });
  // lo que pasa en diálogos y menú no llega al resto: si no, el mismo clic cerraría el diálogo recién abierto
  $('#capa').addEventListener('click', (ev) => { ev.stopPropagation(); if (ev.target.classList.contains('velo') && $('.fin button')) cerrarCapa(); });
  document.addEventListener('change', (ev) => {
    const e = ev.target;
    if (e.id === 'archivo') { if (e.files[0]) abrirArchivo(e.files[0]); e.value = ''; return; }
    if (e.id === 'planillas') { if (e.files.length) importarPlanillas(e.files).then(() => { e.value = ''; }); return; }
    if (e.id === 'listaIds') { if (e.files[0]) abrirIds(e.files[0]).then(() => { e.value = ''; }); return; }
    if (e.id === 'idsPrefijos') { prefijos = e.value; filtrarIds(); return; }
    if (e.id === 'archivoIdioma') {
      if (e.files[0]) e.files[0].text().then((t) => { const doc = JSON.parse(t); IDIOMAS.armar(doc); conRadio('Instalando…', (c) => instalarIdioma(c, doc)); }).catch(() => dialogo('No se pudo abrir', '<p>Ese archivo no es un idioma de OpenDMR.</p>', [['Cerrar', 'r']])).finally(() => { e.value = ''; });
      return;
    }
    if (e.id === 'foto') { if (e.files[0]) elegirImagen(e.files[0]); e.value = ''; return; }
    if (e.id === 'rellenar') { rellenar = e.checked; return; }
    const k = e.dataset.k;
    if (!k) return;
    const v = e.type === 'checkbox' ? e.checked : e.value, id = sel;
    const hacer = () => {
      if (sec === 'canales') CP.ponerCanal(cp, id, k, v);
      else if (sec === 'contactos') CP.ponerContacto(cp, id, k, v);
      else if (sec === 'vfo') CP.ponerCanal(cp, k[0] === 'A' ? CP.VFO_A : CP.VFO_B, k.slice(2), v);
      else if (sec === 'aprs') CP.ponerAprs(cp, id, k, v);
      else if (sec === 'general') CP.ponerGeneral(cp, k, v);
      else if (sec === 'ajustes') AJ.ponerAjuste(cp, k, v);
      else if (sec === 'mensajes') EX.ponerFrase(cp, Number(k), v);
      else if (sec === 'satelites') { const [i, c] = k.split(':'); EX.ponerSatelite(cp, Number(i), c, v); }
      else if (sec === 'temas') { if (k === 'nombreTema') EX.nombrarTema(cp, temaSel, v); else EX.ponerColor(cp, temaSel, Number(k), v); }
      else conjunto().poner(cp, id, { nombre: v });
    };
    setTimeout(() => intentar(hacer));  // después del Tab o del clic que sacó el foco
  });
  document.addEventListener('input', (ev) => { if (ev.target.id === 'buscar') { buscar = ev.target.value; pintar(); } });
  document.addEventListener('contextmenu', (ev) => {
    if (!cp || ev.target.closest('input,select,#capa')) return;  // en los campos queda el menú del navegador (copiar, pegar)
    ev.preventDefault();
    const tr = ev.target.closest('tr[data-id]');
    if (tr) { sel = Number(tr.dataset.id); pintar(); }
    menuFila(ev.clientX, ev.clientY);
  });
  document.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (ev.ctrlKey && k === 'o') { ev.preventDefault(); $('#archivo').click(); }
    else if (ev.ctrlKey && k === 's') { ev.preventDefault(); document.activeElement.blur(); setTimeout(guardarArchivo, 20); }
    else if (ev.key === 'Escape') { if (!$('#avance')) cerrarCapa(); }
    else if (ev.target.matches('tr[data-id]') && (ev.key === 'Enter' || ev.key === 'Delete')) { sel = Number(ev.target.dataset.id); if (ev.key === 'Delete') quitar(); else pintar(); }
  });
  document.addEventListener('dragover', (ev) => ev.preventDefault());
  document.addEventListener('drop', (ev) => { ev.preventDefault(); if (ev.dataTransfer.files[0]) abrirArchivo(ev.dataTransfer.files[0]); });
  addEventListener('beforeunload', (ev) => { if (sucio) ev.preventDefault(); });
  pintar();
})();
