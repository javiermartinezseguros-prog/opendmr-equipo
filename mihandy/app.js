(function () {
  'use strict';
  const VERSION = '0.33.0';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const ICO = {
    canales: 'M4 7h16M4 12h16M4 17h16M9 5v4M15 10v4M7 15v4', zonas: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    contactos: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', listas: 'M9 11a3 3 0 100-6 3 3 0 000 6zM17 12a2.5 2.5 0 100-5M3 20c0-3 3-5 6-5s6 2 6 5M16 15c3 0 5 2 5 5',
    leer: 'M12 4v12M7 11l5 5 5-5M5 20h14',
    vfo: 'M4 9h16v11H4zM7 9l10-6M9 15a2 2 0 104 0 2 2 0 00-4 0M16 13h1', aprs: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
    general: 'M4 4h16v16H4zM9 10a2 2 0 104 0 2 2 0 00-4 0M7 17c0-4 8-4 8 0M16 8h2',
    ajustes: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M16 4v4M8 10v4M18 16v4', escaneo: 'M20 12a8 8 0 11-3-6M20 4v5h-5M8 12h8',
    claveAdp: 'M6 11V8a6 6 0 1112 0v3M5 11h14v10H5z', soloRx: 'M12 21a9 9 0 100-18 9 9 0 000 18zM5.5 5.5l13 13',
    atajos: 'M3 6h18v12H3zM6 9h.01M9 9h.01M12 9h.01M15 9h.01M18 9h.01M6 12h.01M9 12h.01M12 12h.01M15 12h.01M18 12h.01M8 15h8',
    escribir: 'M12 20V8M7 13l5-5 5 5M5 4h14',
    csv: 'M4 4h16v16H4zM4 9h16M4 15h16M10 4v16',
    depuracion: 'M8 8h8v8a4 4 0 01-8 0zM9 5l2 3M15 5l-2 3M4 12h4M16 12h4M5 19l3-2M19 19l-3-2',
    mensajes: 'M4 5h16v11H9l-5 4z', satelites: 'M5 15l4 4M9 9l6 6M7 11l4-4M13 17l4-4M15 5a4 4 0 014 4M15 2a7 7 0 017 7',
    temas: 'M12 3a9 9 0 100 18c2 0 1-2 2-3s7 1 7-6-4-9-9-9zM7 11h.01M10 7h.01M15 7h.01',
    mapas: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    ids: 'M3 5h18v14H3zM7 15c0-3 6-3 6 0M10 10h.01M15 9h3M15 13h3',
    idiomas: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
    firmware: 'M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
    modulos: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
    abrir: 'M3 6h6l2 2h10v11H3z', guardar: 'M5 4h11l3 3v13H5zM8 4v5h7M8 20v-6h8v6', ayuda: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9 9a3 3 0 115 2c-2 1-2 2-2 3M12 17h.1',
    mas: 'M12 5v14M5 12h14', duplicar: 'M9 9h11v11H9zM5 15H4V4h11v1', quitar: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
    subir: 'M12 19V5M6 11l6-6 6 6', bajar: 'M12 5v14M6 13l6 6 6-6',
    uv32: 'M7 3h10v18H7zM9 3v3h6V3M12 18h.01', conectar: 'M8 9V6a4 4 0 118 0v3M5 9h14v12H5zM12 14v3',
    uv32pant: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M16 4v4M8 10v4M18 16v4',
    uv32radio: 'M4 11a8 8 0 0116 0M7 11a5 5 0 0110 0M9 11a2 2 0 114 0c0 1-2 2-2 9h0',
    uv32bt: 'M7 7l10 10-5 4V3l5 4L7 17',
    uv32gps: 'M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
    uv32dtmf: 'M9 20a7 7 0 100-14 7 7 0 000 14zM6.5 13h.01M9.5 13h.01M12.5 13h.01M6.5 16h.01M9.5 16h.01M12.5 16h.01M18 4l2 2-2 2',
    uv32mapas: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    ubicacion: 'M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
    cambiar: 'M4 7h12l-3-3M20 17H8l3 3',
    uv32fw: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    uv32fwi: 'M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
    uv32rep: 'M4 11a8 8 0 0116 0M7 11a5 5 0 0110 0M9 11a2 2 0 114 0c0 1-2 2-2 9h0M3 20h18',
    uv32sat: 'M5 15l4 4M9 9l6 6M7 11l4-4M13 17l4-4M15 5a4 4 0 014 4M15 2a7 7 0 017 7',
  };
  const ico = (n) => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICO[n]}"/></svg>`;
  const LOGO = '<svg width="30" height="30" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0f766e"/><g fill="#fff"><rect x="15" y="24" width="34" height="32" rx="6"/><rect x="20" y="7" width="8" height="22" rx="3"/></g><circle cx="32" cy="40" r="8" fill="#0f766e"/></svg>';
  // el menú, agrupado por títulos como en la maqueta aprobada
  const MENU_DM32UV = [
    ['Programación', [['canales', 'Canales'], ['zonas', 'Zonas'], ['contactos', 'Contactos'], ['listas', 'Listas TG'], ['vfo', 'VFO'], ['escaneo', 'Escaneo']]],
    ['Comunicación', [['aprs', 'APRS'], ['mensajes', 'Mensajes'], ['satelites', 'Satélites'], ['ids', 'IDs DMR']]],
    ['Mapas', [['mapas', 'Mapas']]],
    ['Radio', [['general', 'General'], ['ajustes', 'Ajustes de radio'], ['claveAdp', 'Clave ADP (P25)'], ['soloRx', 'Solo Rx (P25)'], ['atajos', 'Atajos de teclado'], ['temas', 'Temas'], ['idiomas', 'Idiomas'], ['modulos', 'Firmware a medida'], ['firmware', 'Instalar firmware'], ['depuracion', 'Depuración']]],
  ];
  const MENU_UV32 = [
    ['Baofeng UV-32', [['uv32', 'Lista de canales']]],
    ['Radio', [['uv32pant', 'Pantalla y sonido'], ['uv32radio', 'Radio'], ['uv32bt', 'Bluetooth']]],
    ['GPS y mapas', [['uv32gps', 'GPS y APRS'], ['uv32dtmf', 'Contactos DTMF'], ['uv32mapas', 'Mapas']]],
    ['Repetidoras y satélites', [['uv32rep', 'Repetidoras'], ['uv32sat', 'Satélites']]],
    ['Firmware', [['uv32fw', 'Firmware a medida'], ['uv32fwi', 'Instalar firmware']]],
  ];
  const MENU = [...MENU_DM32UV, ...MENU_UV32];
  // secciones que no necesitan tener un .opendmr abierto
  const SIN_CODEPLUG = ['uv32', 'uv32pant', 'uv32radio', 'uv32bt', 'uv32gps', 'uv32dtmf', 'uv32mapas', 'uv32fw', 'uv32fwi', 'uv32rep', 'uv32sat'];
  const SECCIONES = MENU.flatMap(([, l]) => l);

  let base = null, rellenar = true, cp = null, archivo = '', sucio = false, sec = 'canales', sel = null, buscar = '';
  let radioElegida = null;
  try { radioElegida = localStorage.getItem('mihandy_radio'); } catch (e) { /* sin localStorage (archivo:// o privado): siempre pregunta */ }
  if (radioElegida === 'uv32') sec = 'uv32';
  // ---- UV-32 (WaveX): estado propio, aparte del codeplug del DM-32UV ----
  let uv32Lista = [], uv32Sel = null, uv32Info = null, uv32Leido = false, uv32Zonas = [];
  let uv32Contactos = null, uv32ContactoSel = null;  // Contactos DTMF: [{id, nombre}], null = no leídos todavía
  let uv32AjPalabras = null, uv32AjOriginal = null;  // Ajustes (página interna): se leen y se mandan de a una palabra
  let uv32Repetidoras = null, uv32RepArchivo = null, uv32RepResultado = null;  // Repetidoras: lista ya en unidades de la radio
  let uv32Satelites = [], uv32MiPosicion = { lat: '', lon: '', alt: '0' }, uv32SatDias = 3, uv32SatElevMin = 0, uv32SatCalculo = null, uv32SatPegado = '';
  let uv32RepRadioKm = 150, uv32RepTodas = null;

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
      radioElegida = 'dm32uv'; try { localStorage.setItem('mihandy_radio', 'dm32uv'); } catch (e2) {}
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
  async function escribirRadio() {
    if (!cp) return;
    if (!navigator.serial) return dialogo('Hace falta Chrome o Edge', '<p>Este navegador no puede usar el cable. Abrí MiHandy con Google Chrome o Microsoft Edge.</p>', [['Aceptar', 'v']]);
    if (!base) {
      // un archivo abierto del disco (Ctrl+O), no leído ahora: hace falta ver cómo está la radio
      // en este momento para saber qué cambió y para la copia de seguridad. Todavía no se escribe nada.
      let canal = null, seguir = true;
      try {
        canal = await Radio.abrirPuerto();
        dialogo('Leyendo la radio…', '<p>Para saber qué hace falta cambiar, primero se lee cómo está la radio ahora. Dejala prendida y no saques el cable. No se escribe nada.</p><progress id="avance" max="1" value="0" style="width:100%"></progress>', [['Detener', 'r', () => { seguir = false; }]]);
        await Radio.guardarAjustes(canal);
        base = await Radio.leer(canal, (f) => { const p = $('#avance'); if (p) p.value = f; }, () => seguir);
        cerrarCapa();
      } catch (e) {
        cerrarCapa();
        if (e.name === 'NotFoundError') return;
        return dialogo('No se pudo leer la radio', `<p>${esc(e.message)}</p><p>No se modificó nada. Cerrá otros programas que usen el cable.</p>`, [['Cerrar', 'r'], ['Reintentar', 'p', escribirRadio]]);
      } finally {
        if (canal) await canal.cerrar().catch(() => {});
      }
      if (!seguir || !base) return;
    }
    const nuevo = CP.guardar(cp);
    if (nuevo.every((x, i) => x === base[i])) return dialogo('No hay cambios', '<p>La radio ya está igual.</p>', [['Aceptar', 'v']]);
    dialogo('¿Escribir en la radio?', '<p>Se escriben solo tus cambios. Antes se descarga una copia de cómo está la radio ahora.</p><p><b>No la apagues ni saques el cable.</b> Al terminar, la radio se reinicia sola.</p>', [['Cancelar', 'r'], ['Escribir', 'v', async () => {
      let canal = null;
      try {
        canal = await Radio.abrirPuerto();
        dialogo('Escribiendo en la radio…', '<p>No la apagues ni saques el cable.</p><progress id="avance" max="1" value="0" style="width:100%"></progress>', []);
        const h = new Date().toLocaleString('sv').slice(0, 16).replace(/[: ]/g, '-');  // hora local
        const { escritos, omitidos, real } = await Radio.escribir(canal, base, nuevo, (b) => bajar(b, `antes-de-escribir-${h}.opendmr`), (f) => { const p = $('#avance'); if (p) p.value = f; });
        base = real; sucio = false; cerrarCapa(); pintar();
        const aviso = omitidos.length ? `<p><b>Esto no se pudo cambiar por el cable</b> (la radio lo protege; cambialo desde su propio menú): ${omitidos.map(esc).join('; ')}.</p>` : '';
        if (!escritos) dialogo('No se grabó nada', `<p>Todo lo que habías cambiado es de lo que la radio protege contra el cable.</p>${aviso}`, [['Aceptar', 'v']]);
        else dialogo('✔ Listo', `<p>Se escribieron ${escritos} bytes y se comprobaron leyéndolos de nuevo. La radio se está reiniciando.</p><p>La copia anterior quedó en Descargas.</p>${aviso}`, [['Aceptar', 'v']]);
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
      `<div class="f"><div class="card listaTemas">${lista_}</div><div class="card" style="flex:1;padding:12px;overflow:auto">${t.propio ? `<div class="g">${campo('Nombre', 'nombreTema', t.nombre)}</div>` : ''}<div class="colores">${EX.COLORES.map((n, j) => `<label><input type="color" data-k="${j}" value="${c[j]}"> ${n}</label>`).join('')}</div></div>${muestra}${tarjetaFondos()}</div>`;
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

  // ---- firmware a medida: arma el comando `make` para compilar con los módulos elegidos ----
  // De fábrica (src/Makefile): M17 y D-STAR afuera; el resto, adentro.
  let modulos = { M17: false, DSTAR: false, DATOS: true, TIER3: true, MAPAS: true, P25: true, NXDN: true, YSF: true, GPS: true, SATELITES: true, JUEGOS: false, SNAKE: true, PACMAN: true, TETRIS: true };
  const JUEGOS_LISTA = ['SNAKE', 'PACMAN', 'TETRIS'];
  // Los juegos solo cuentan si «Juegos» está prendido: así el comando nunca manda SNAKE/PACMAN/TETRIS=1 «sueltos».
  const banderasMake = () => Object.entries(modulos).map(([k, v]) => `${k}=${(JUEGOS_LISTA.includes(k) ? modulos.JUEGOS && v : v) ? 1 : 0}`).join(' ');
  const comandoMake = () => 'make clean && make ' + banderasMake();
  const comandoInstalador = (script) => `${script} ${banderasMake()}`;

  // ---- firmware a medida del UV-32 (WaveX): banderas propias del build.sh de ese firmware, aparte ----
  let modulosUv32 = { AU_CB: false, PAGER: false, GAMES: false, WIDE: false, RXLOCK: false };
  const banderasMakeUv32 = () => Object.entries(modulosUv32).map(([k, v]) => `WX_${k}=${v ? 1 : 0}`).join(' ');
  const comandoMakeUv32 = () => `(cd src && ${banderasMakeUv32()} sh build.sh)`;
  function verModulos() {
    const chk = (clave, etiqueta, desc, deshabilitado) => `<label class="fila" style="${deshabilitado ? 'opacity:.55' : ''}"><span><b>${etiqueta}</b><br><small style="color:var(--sub)">${desc}</small></span><span class="sw"><input type="checkbox" data-mod="${clave}" ${modulos[clave] ? 'checked' : ''} ${deshabilitado ? 'disabled' : ''}><span></span></span></label>`;
    return titulo('Firmware a medida', 'Elegí qué módulos lleva, para ahorrar memoria del handy', '') + `<div class="f modulos">
      <div class="card">
        <p><small style="color:var(--sub)">Siempre incluidos: DMR, FM y APRS.</small></p>
        ${chk('M17', 'M17', 'Voz y SMS por M17')}
        ${chk('DSTAR', 'D-STAR', 'Voz por D-STAR')}
        ${chk('P25', 'P25 (fase 1)', 'Voz P25 convencional, solo escucha')}
        ${chk('NXDN', 'NXDN', 'Voz NXDN')}
        ${chk('YSF', 'YSF (Fusion)', 'Voz System Fusion')}
      </div>
      <div class="card">
        <p><small style="color:var(--sub)">Datos y extras</small></p>
        ${chk('DATOS', 'ACARS / VDL2 / POCSAG', 'Recibir datos de avión y paginación')}
        ${chk('TIER3', 'DMR Tier III', 'Zonas «T3 …», solo escucha')}
        ${chk('MAPAS', 'Mapas', 'Ver el mapa en la pantalla de la radio')}
        ${chk('GPS', 'GPS', 'Receptor GPS (ubicación propia)')}
        ${chk('SATELITES', 'Satélites', 'Pasadas de satélites de radioaficionados')}
      </div>
      <div class="card" style="flex-basis:280px">
        <p><small style="color:var(--sub)">Juegos (nuevo, experimental: apagado si no se tilda)</small></p>
        ${chk('JUEGOS', 'Juegos', 'Menú «Juegos» en el handy')}
        ${chk('SNAKE', 'Snake', modulos.JUEGOS ? 'Entra en el menú «Juegos»' : 'Apagado: prendé «Juegos» primero', !modulos.JUEGOS)}
        ${chk('PACMAN', 'Pac-Man', modulos.JUEGOS ? 'Entra en el menú «Juegos»' : 'Apagado: prendé «Juegos» primero', !modulos.JUEGOS)}
        ${chk('TETRIS', 'Tetris', modulos.JUEGOS ? 'Entra en el menú «Juegos»' : 'Apagado: prendé «Juegos» primero', !modulos.JUEGOS)}
        <small style="color:var(--sub)">Con «Juegos» prendido, elegí al menos uno. Los tres juntos no van con <code>DEBUG=</code>.</small>
      </div>
      <div class="card cajaComando" style="flex-basis:420px;padding:9px;background:var(--campo)">
        <p><b>Si ya tenés el compilador</b></p>
        <code id="comandoMake" style="user-select:all">${esc(comandoMake())}</code>
        <div style="margin-top:6px">${boton('modulosCopiar', 'Copiar comando', 'copiar', 'v')}</div>
      </div>
      <div class="card cajaComando" style="flex-basis:420px;padding:9px;background:var(--campo)">
        <p><b>Si no lo tenés</b> (lo instala solo, ~300&nbsp;MB)</p>
        <p><small style="color:var(--sub)">Linux o WSL:</small><br><code style="user-select:all">${esc(comandoInstalador('tools/toolchain/instalar.sh'))}</code></p>
        <p><small style="color:var(--sub)">Windows (PowerShell):</small><br><code style="user-select:all">${esc(comandoInstalador('.\\tools\\toolchain\\instalar.ps1'))}</code></p>
        <div style="margin-top:6px">${boton('modulosCopiarInstalador', 'Copiar para Linux/WSL', 'copiar', '')}</div>
      </div>
      <p style="flex-basis:100%;margin:0"><small style="color:var(--sub)">Pegalo en la terminal, adentro de <code>fuente-v2</code>. Para instalarlo en el handy, usá <b>Instalar firmware</b>.</small></p>
      </div>`;
  }

  // ---- instalar firmware: solo verifica si el handy es compatible, por ahora (no escribe nada) ----
  let firmwareArchivo = null, firmwareDatos = null, firmwareResultado = null;
  async function conBootloader(hacer) {
    if (!navigator.serial) return dialogo('Hace falta Chrome o Edge', '<p>Este navegador no puede usar el cable. Abrí MiHandy con Google Chrome o Microsoft Edge.</p>', [['Aceptar', 'v']]);
    let canal = null;
    try {
      canal = await Bootloader.abrirPuerto();
      dialogo('Verificando compatibilidad', '<p id="estadoBoot">Preparando…</p><progress id="avanceBoot" max="1" value="0" style="width:100%"></progress>', []);
      await hacer(canal);
    } catch (e) {
      cerrarCapa();
      if (e.name !== 'NotFoundError') dialogo('No se pudo completar', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]);
    } finally {
      if (canal) await canal.cerrar().catch(() => {});
    }
  }
  async function verificarCompatibilidad(canal) {
    const r = await Bootloader.verificar(canal, {
      avisar: (t) => { const p = $('#estadoBoot'); if (p) p.textContent = t; },
      avanzar: (f) => { const p = $('#avanceBoot'); if (p) p.value = f; },
    });
    firmwareResultado = r;
    cerrarCapa(); pintar();
    const motivo = r.compatible ? (r.firmwareActual ? `<p>Firmware que tiene ahora: <b>${esc(r.firmwareActual)}</b>.</p>` : `<p>${esc(r.motivo)}</p>`) : `<p>${esc(r.motivo)}</p>`;
    dialogo(r.compatible ? '✔ Es compatible' : '✘ No es compatible', motivo, [['Aceptar', 'v']]);
  }
  async function instalarFirmware(canal) {
    const r = await Firmware.actualizar(canal, firmwareArchivo.bytes, firmwareDatos ? firmwareDatos.bytes : null, {
      avisar: (t) => { const p = $('#estadoFw'); if (p) p.textContent = t; },
      avanzar: (f) => { const p = $('#avanceFw'); if (p) p.value = f; },
    });
    cerrarCapa();
    const aviso = firmwareDatos ? '' : '<p><b>Ojo:</b> instalaste solo el programa, sin los datos (opendmr_data.bin): las letras con tilde se van a ver como "?" y no va a andar la voz digital.</p>';
    dialogo('✔ Firmware instalado', `<p>${r.sectoresEscritos} de ${r.sectoresTotales} sectores grabados (el resto ya estaba igual). La radio se reinició sola.</p>${aviso}`, [['Aceptar', 'v']]);
  }
  async function conActualizador(hacer) {
    if (!navigator.serial) return dialogo('Hace falta Chrome o Edge', '<p>Este navegador no puede usar el cable. Abrí MiHandy con Google Chrome o Microsoft Edge.</p>', [['Aceptar', 'v']]);
    let canal = null;
    try {
      canal = await Firmware.abrirPuerto();
      dialogo('Instalando firmware', '<p id="estadoFw">Preparando…</p><progress id="avanceFw" max="1" value="0" style="width:100%"></progress><p><b>No apagues la radio ni saques el cable.</b></p>', []);
      await hacer(canal);
    } catch (e) {
      cerrarCapa();
      if (e.name !== 'NotFoundError') dialogo('No se pudo completar', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]);
    } finally {
      if (canal) await canal.cerrar().catch(() => {});
    }
  }
  function verFirmware() {
    const a = firmwareArchivo, d = firmwareDatos;
    const sirve = a && firmwareResultado && firmwareResultado.compatible ? Bootloader.firmwareSirve(a.bytes, (firmwareResultado.idPrograma[2] === 0x15 ? 2 : 1) << 20) : null;
    const puedeEscribir = !!(a && firmwareResultado && firmwareResultado.compatible && !sirve);
    const estadoArchivo = !a ? '<p>Todavía no elegiste el archivo.</p>'
      : `<p><b>${esc(a.nombre)}</b> (${a.bytes.length.toLocaleString('es-AR')} bytes)${sirve ? ` — <span class="mal">${esc(sirve)}</span>` : firmwareResultado && firmwareResultado.compatible ? ' — <span class="bien">sirve para este handy</span>' : ''}</p>`;
    const estadoDatos = !d ? '<p>Opcional: sin este archivo, el firmware queda sin letras con tilde ni voz digital.</p>'
      : `<p><b>${esc(d.nombre)}</b> (${d.bytes.length.toLocaleString('es-AR')} bytes)</p>`;
    const estadoCompat = !firmwareResultado ? '<p>Todavía no verificaste la compatibilidad.</p>'
      : firmwareResultado.compatible
        ? `<p class="bien">✔ Compatible.${firmwareResultado.firmwareActual ? ` Tiene: <b>${esc(firmwareResultado.firmwareActual)}</b>.` : ' No le encuentro marca de DM-32 conocida.'}</p>`
        : `<p class="mal">✘ No compatible: ${esc(firmwareResultado.motivo)}</p>`;
    return titulo('Instalar firmware', 'Por el cable, directo con el handy (no hace falta el codeplug)', '') + `<div class="f"><div class="card" style="width:520px;padding:14px;display:flex;flex-direction:column;gap:12px;align-items:flex-start">
      <div>1. ${boton('firmwareElegir', 'Elegir el archivo (opendmr.bin)', 'abrir')}</div>${estadoArchivo}
      <div>1b. ${boton('firmwareElegirDatos', 'Elegir los datos (opendmr_data.bin)', 'abrir')}</div>${estadoDatos}
      <div>2. ${boton('firmwareVerificar', 'Verificar compatibilidad', 'leer')}</div>${estadoCompat}
      <small>Esto apaga y prende la radio: no toca el codeplug ni las zonas/canales guardados en ella.</small>
      <hr style="width:100%">
      <div>3. ${boton('firmwareEscribir', 'Escribir en la radio', 'escribir', 'v', puedeEscribir ? '' : 'disabled')}</div>
      <small>Verificá primero la compatibilidad (paso 2) con este mismo archivo elegido. <b>Después del paso 2, apagá la radio y volvé a prenderla normal</b> (dejala arrancar del todo): el paso 2 la deja esperando el cargador del chip, y este paso necesita el firmware ya corriendo. No apagues la radio ni saques el cable mientras graba: puede tardar varios minutos.</small>
      </div></div>`;
  }

  // ---- instalar firmware en el UV-32: habla con el cargador de fábrica (nunca con lo que ya está
  //      corriendo), el mismo protocolo que instalar-es.html y docs/HARDWARE.md. No hay forma de leer
  //      nada del handy por este camino: "verificar" es solo mirar el archivo (se hace solo, al elegirlo) ----
  let uv32FwArchivo = null, uv32FwResultado = null;
  async function conUv32Fwi(hacer) {
    if (!navigator.serial) return dialogo('Hace falta Chrome o Edge', '<p>Este navegador no puede usar el cable. Abrí MiHandy con Google Chrome o Microsoft Edge.</p>', [['Aceptar', 'v']]);
    let canal = null;
    try {
      canal = await UV32Firmware.abrirPuerto();
      dialogo('Instalando firmware', '<p id="estadoUv32Fwi">Preparando…</p><progress id="avanceUv32Fwi" max="1" value="0" style="width:100%"></progress><p><b>No apagues la radio ni saques el cable.</b></p>', []);
      await hacer(canal);
    } catch (e) {
      cerrarCapa();
      if (e.name !== 'NotFoundError') dialogo('No se pudo completar', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]);
    } finally {
      if (canal) await canal.cerrar().catch(() => {});
    }
  }
  async function uv32InstalarFirmware(canal) {
    const r = await UV32Firmware.grabarImagen(canal, uv32FwArchivo.bytes, {
      avisar: (t) => { const p = $('#estadoUv32Fwi'); if (p) p.textContent = t; },
      avanzar: (f) => { const p = $('#avanceUv32Fwi'); if (p) p.value = f; },
    });
    cerrarCapa();
    dialogo('✔ Firmware instalado', `<p>${r.bloques} bloque${r.bloques === 1 ? '' : 's'} grabados. La radio se reinició sola.</p>`, [['Aceptar', 'v']]);
  }
  function verUv32Fwi() {
    const a = uv32FwArchivo, r = uv32FwResultado;
    const estadoArchivo = !a ? '<p>Todavía no elegiste el archivo.</p>' : `<p><b>${esc(a.nombre)}</b> (${a.bytes.length.toLocaleString('es-AR')} bytes)</p>`;
    const estadoCompat = !r ? '' : r.sirve ? `<p class="bien">✔ El archivo parece un firmware de UV-32 (${r.bloques} bloques de 1024).</p>` : `<p class="mal">✘ ${esc(r.motivo)}</p>`;
    return titulo('Instalar firmware (UV-32)', 'Por el cable, directo con el handy', '') + `<div class="f"><div class="card" style="width:520px;padding:14px;display:flex;flex-direction:column;gap:12px;align-items:flex-start">
      <div>1. ${boton('uv32fwiElegir', 'Elegir el archivo (austral-hornero.bin)', 'abrir')}</div>${estadoArchivo}${estadoCompat}
      <small>Este cargador no sabe leer nada de la radio (a diferencia del DM-32UV): no hay forma de confirmar el modelo antes de escribir, solo de mirar que el archivo elegido tenga la forma de un firmware de UV-32.</small>
      <hr style="width:100%">
      <div>2. ${boton('uv32fwiEscribir', 'Escribir en la radio', 'escribir', 'v', a && r && r.sirve ? '' : 'disabled')}</div>
      <small><b>Apagá la radio, esperá dos segundos y volvé a prenderla normal</b> (sin botones) recién al apretar este botón: el cargador solo escucha unos 250&nbsp;ms después de prender. No apagues la radio ni saques el cable mientras graba: puede tardar varios minutos. Si un bloque falla, no sigue sola: lo ya grabado bien queda, y se puede volver a intentar.</small>
      </div></div>`;
  }

  // ---- UV-32 (WaveX): "enlace con el sitio" por el mismo cable, lista de canales propia (no es el .opendmr
  //      del DM-32UV: esto no necesita ningún archivo abierto) ----
  async function conUv32(titulo_, hacer) {
    if (!navigator.serial) return dialogo('Hace falta Chrome o Edge', '<p>Este navegador no puede usar el cable. Abrí MiHandy con Google Chrome o Microsoft Edge.</p>', [['Aceptar', 'v']]);
    let canal = null;
    try {
      canal = await UV32.abrirPuerto();
      dialogo(titulo_, '<p id="estadoUv32">Preparando…</p><progress id="avanceUv32" max="1" value="0" style="width:100%"></progress><p><b>No apagues la radio ni saques el cable.</b></p>', []);
      await UV32.abrirEnlace(canal);
      await hacer(canal);
    } catch (e) {
      cerrarCapa();
      dialogo('No se pudo completar', `<p>${esc(e.message)}</p>`, [['Cerrar', 'r']]);
    } finally {
      if (canal) await canal.cerrar().catch(() => {});
    }
  }
  async function uv32Conectar(canal) {
    await UV32.hola(canal);
    uv32Info = await UV32.version(canal);
    cerrarCapa(); pintar();
    dialogo('Radio conectada', `<p>Firmware ${esc(UV32.nombreFirmware(uv32Info))}.</p>`, [['Aceptar', 'v']]);
  }
  // Una sola lectura para toda la sección UV-32 (canales, zonas, ajustes y contactos DTMF): así ninguna de
  // las páginas (Lista de canales, Pantalla y sonido, Radio, GPS y APRS, Contactos DTMF) vuelve a pedir leer.
  async function uv32LeerTodo(canal) {
    await UV32.hola(canal);
    uv32Info = await UV32.version(canal);
    uv32Lista = await UV32.leerCanales(canal, (f) => { const p = $('#avanceUv32'); if (p) p.value = f; });
    uv32Zonas = await UV32.leerZonas(canal);
    uv32Sel = uv32Lista.length ? 0 : null; uv32Leido = true;
    uv32AjPalabras = await UV32.leerAjustes(canal);
    uv32AjOriginal = uv32AjPalabras.slice();
    uv32Contactos = await UV32.leerContactosDtmf(canal);
    uv32ContactoSel = uv32Contactos.length ? 0 : null;
    uv32Repetidoras = await UV32.leerRepetidoras(canal);
    const { satelites } = await UV32.leerSatelites(canal);
    uv32Satelites = satelites.map((s) => ({ nombre: s.nombre, bajada: s.bajada / 1e5, subida: s.subida / 1e5, tono: s.tono ? UV32.TONOS_CTCSS[s.tono - 1] : 0, l1: '', l2: '', cat: null }));
    cerrarCapa(); pintar();
    dialogo('Radio leída entera', `<p>${uv32Lista.length} canal${uv32Lista.length === 1 ? '' : 'es'}, los ajustes, ${uv32Contactos.length} contacto${uv32Contactos.length === 1 ? '' : 's'} DTMF, ${uv32Repetidoras.length} repetidora${uv32Repetidoras.length === 1 ? '' : 's'} y ${uv32Satelites.length} satélite${uv32Satelites.length === 1 ? '' : 's'}.</p>
      ${uv32Satelites.length ? '<p><small>Los satélites leídos no traen el TLE (la radio no lo guarda, ya viene convertido en pasadas): para volver a calcular pasadas elegilos de nuevo en el Catálogo.</small></p>' : ''}`, [['Aceptar', 'v']]);
  }
  async function uv32EscribirCanales(canal) {
    await UV32.hola(canal);
    uv32Info = await UV32.version(canal);
    await UV32.escribirCanales(canal, uv32Lista, (f) => { const p = $('#avanceUv32'); if (p) p.value = f; });
    if (uv32Zonas.length) await UV32.escribirZonas(canal, uv32Zonas);
    await UV32.terminar(canal, true);
    cerrarCapa(); pintar();
    dialogo('✔ Canales grabados', `<p>${uv32Lista.length} canal${uv32Lista.length === 1 ? '' : 'es'} escritos en la radio.</p>`, [['Aceptar', 'v']]);
  }
  async function uv32EscribirAjustes(canal) {
    await UV32.hola(canal);
    uv32Info = await UV32.version(canal);
    let cambios = 0;
    for (let i = 0; i < uv32AjPalabras.length; i++) {
      if (uv32AjPalabras[i] !== uv32AjOriginal[i]) { await UV32.escribirPalabraAjuste(canal, i, uv32AjPalabras[i]); cambios++; }
    }
    await UV32.terminar(canal, true);
    uv32AjOriginal = uv32AjPalabras.slice();
    cerrarCapa(); pintar();
    dialogo('✔ Ajustes grabados', `<p>${cambios} cambio${cambios === 1 ? '' : 's'} grabado${cambios === 1 ? '' : 's'}. La radio se reinicia sola para que valgan.</p>`, [['Aceptar', 'v']]);
  }
  async function uv32EscribirContactos(canal) {
    await UV32.hola(canal);
    uv32Info = await UV32.version(canal);
    await UV32.escribirContactosDtmf(canal, uv32Contactos);
    await UV32.terminar(canal, true);
    cerrarCapa(); pintar();
    dialogo('✔ Contactos grabados', `<p>${uv32Contactos.length} contacto${uv32Contactos.length === 1 ? '' : 's'} escrito${uv32Contactos.length === 1 ? '' : 's'} en la radio.</p>`, [['Aceptar', 'v']]);
  }
  async function uv32EscribirRepetidoras(canal) {
    await UV32.hola(canal);
    uv32Info = await UV32.version(canal);
    const lista = uv32RepResultado.repetidoras;
    await UV32.escribirRepetidoras(canal, lista, (f) => { const p = $('#avanceUv32'); if (p) p.value = f; });
    await UV32.terminar(canal, true);
    uv32Repetidoras = lista;
    cerrarCapa(); pintar();
    dialogo('✔ Repetidoras grabadas', `<p>${lista.length} repetidora${lista.length === 1 ? '' : 's'} escrita${lista.length === 1 ? '' : 's'} en la radio.</p>`, [['Aceptar', 'v']]);
  }
  async function uv32EscribirSatelites(canal) {
    if (!uv32SatCalculo) return;
    await UV32.hola(canal);
    uv32Info = await UV32.version(canal);
    await UV32.escribirSatelites(canal, uv32SatCalculo.satelites, uv32SatCalculo.pases, (f) => { const p = $('#avanceUv32'); if (p) p.value = f; });
    await UV32.terminar(canal, true);
    cerrarCapa(); pintar();
    dialogo('✔ Satélites grabados', `<p>${uv32SatCalculo.satelites.length} satélite${uv32SatCalculo.satelites.length === 1 ? '' : 's'} y ${uv32SatCalculo.pases.length} pasada${uv32SatCalculo.pases.length === 1 ? '' : 's'} escritas en la radio.</p>`, [['Aceptar', 'v']]);
  }
  // Un archivo .json con { zonas: ["CEPA","LUJAN"], canales: [{nombre,frecuencia (MHz),corrimiento (MHz),tono (Hz o 0),zona},...] }.
  function uv32DesdeJson(doc) {
    const zonas = Array.isArray(doc.zonas) ? doc.zonas.slice(0, UV32.ZN_MAX) : [];
    const canales = (doc.canales || []).map((x, i) => {
      const nombre_ = x.nombre || ('canal ' + (i + 1));
      const f = Math.round(Number(x.frecuencia) * 1e5);
      if (!(f >= 100000 && f <= 130000000)) throw new Error('Frecuencia inválida en «' + nombre_ + '».');
      const shift = Math.round(Number(x.corrimiento || 0) * 1e5);
      const tono = Number(x.tono) || 0;
      let toneIdx = 0;
      if (tono) {
        const j = UV32.TONOS_CTCSS.findIndex((t) => Math.abs(t - tono) < 0.05);
        if (j < 0) throw new Error('El tono ' + tono + ' Hz no es un tono CTCSS estándar (canal «' + nombre_ + '»).');
        toneIdx = j + 1;
      }
      return { f, shift, num: 0, dcs: 0, tone: toneIdx, flags: 0, nombre: String(nombre_).slice(0, 12).toUpperCase(), zona: Number(x.zona) || 0, mp: 0 };
    });
    return { zonas, canales };
  }
  function uv32Poner(k, v) {
    const c = uv32Lista[uv32Sel];
    if (!c) return;
    if (k === 'u32nombre') { if (v.length > 12) throw new Error('El nombre tiene hasta 12 letras.'); c.nombre = v.toUpperCase(); }
    else if (k === 'u32rx') { const f = Math.round(parseFloat(v) * 1e5); if (!(f >= 100000 && f <= 130000000)) throw new Error('Frecuencia inválida.'); c.f = f; }
    else if (k === 'u32tipoCorrim') { const mag = Math.abs(c.shift) || 60000; c.shift = v === 'simplex' ? 0 : v === 'mas' ? mag : -mag; }
    else if (k === 'u32corrim') { const mag = Math.round(parseFloat(v) * 1e5); if (!(mag >= 0)) throw new Error('Corrimiento inválido.'); c.shift = c.shift < 0 ? -mag : mag; }
    else if (k === 'u32modo') c.mp = (c.mp & 3) | (Number(v) << 2);
    else if (k === 'u32potencia') c.mp = (c.mp & ~3) | Number(v);
    else if (k === 'u32squelch') {
      if (v === 'ninguno') { c.flags &= ~UV32.CH_DCS; c.tone = 0; c.dcs = 0; }
      else if (v === 'ctcss') { c.flags &= ~UV32.CH_DCS; c.dcs = 0; if (!c.tone) c.tone = 13; }
      else { c.flags |= UV32.CH_DCS; c.tone = 0; if (!c.dcs) c.dcs = 23; }
    }
    else if (k === 'u32tono') c.tone = Number(v);
    else if (k === 'u32dcs') { const n = Number(v); if (!(n >= 0 && n <= 999)) throw new Error('Código DCS inválido (000 a 999).'); c.dcs = n; }
    else if (k === 'u32skip') c.flags = v ? (c.flags | UV32.CH_SKIP) : (c.flags & ~UV32.CH_SKIP);
    else if (k === 'u32notx') c.flags = v ? (c.flags | UV32.CH_NOTX) : (c.flags & ~UV32.CH_NOTX);
    else if (k === 'u32zona') { const n = Number(v); if (!(n >= 0 && n <= 255)) throw new Error('Zona inválida (0 a 255).'); c.zona = n; }
  }
  function verElegirRadio() {
    return `<div class="card centro"><h2>¿Con qué radio vas a trabajar?</h2><p>Elegí una para ver solo lo que le sirve a ella. Después podés cambiar con «Cambiar de radio».</p>
      <div style="display:flex;gap:16px;flex-wrap:wrap;justify-content:center">
        ${boton('elegirDm32uv', 'DM-32UV / DM-32', 'general', 'p')}
        ${boton('elegirUv32', 'Baofeng UV-32', 'uv32', 'p')}
      </div></div>`;
  }
  function verUv32() {
    const n = uv32Lista.length;
    const filas = uv32Lista.map((c, i) => `<tr tabindex="0" data-id="${i}" class="${i === uv32Sel ? 'on' : ''}"><td>${i + 1}</td><td>${esc(c.nombre)}</td><td>${(c.f / 1e5).toFixed(4)}</td><td>${c.shift ? ((c.f + c.shift) / 1e5).toFixed(4) : 'Simplex'}</td><td>${c.zona ? esc(uv32Zonas[c.zona - 1] || ('#' + c.zona)) : ''}</td><td>${c.flags & UV32.CH_SKIP ? 'Sí' : 'No'}</td><td><button data-a="uv32Quitar" data-k="${i}" aria-label="Quitar canal">✕</button></td></tr>`);
    const c = uv32Sel !== null ? uv32Lista[uv32Sel] : null;
    let ficha = '<p>Conectá la radio y apretá «Leer todo del handy», o «Añadir» para armar una lista desde cero.</p>';
    if (c) {
      const tipoCorrim = c.shift === 0 ? 'simplex' : c.shift > 0 ? 'mas' : 'menos';
      const tipoSquelch = c.flags & UV32.CH_DCS ? 'dcs' : c.tone ? 'ctcss' : 'ninguno';
      ficha = `<h3>Canal ${uv32Sel + 1}</h3><div class="g">
        ${campo('Nombre (hasta 12)', 'u32nombre', c.nombre)}
        ${campo('Recibe (MHz)', 'u32rx', (c.f / 1e5).toFixed(5))}
        ${lista('Corrimiento', 'u32tipoCorrim', tipoCorrim, [['simplex', 'Simplex'], ['mas', '+ (repetidora)'], ['menos', '− (repetidora)']])}
        ${tipoCorrim !== 'simplex' ? campo('Corrimiento (MHz)', 'u32corrim', (Math.abs(c.shift) / 1e5).toFixed(4)) : ''}
        ${lista('Modo', 'u32modo', c.mp >> 2, [[0, 'Auto'], [1, 'FM'], [2, 'FM angosta'], [3, 'AM'], [4, 'USB']])}
        ${lista('Potencia', 'u32potencia', c.mp & 3, [[0, 'Radio'], [1, 'Baja'], [2, 'Media'], [3, 'Alta']])}
        ${lista('Squelch', 'u32squelch', tipoSquelch, [['ninguno', 'Ninguno'], ['ctcss', 'Tono CTCSS'], ['dcs', 'Código DCS']])}
        ${tipoSquelch === 'dcs' ? campo('Código DCS', 'u32dcs', c.dcs) : tipoSquelch === 'ctcss' ? lista('Tono CTCSS', 'u32tono', c.tone, UV32.TONOS_CTCSS.map((t, i) => [i + 1, t.toFixed(1) + ' Hz'])) : ''}
        ${marca('Saltar en el escaneo', 'u32skip', !!(c.flags & UV32.CH_SKIP))}
        ${marca('No transmite', 'u32notx', !!(c.flags & UV32.CH_NOTX))}
        ${campo('Zona (0 = sin zona)', 'u32zona', c.zona)}
        </div>`;
    }
    const nombresZona = uv32Zonas.map((z, i) => z ? `${i + 1}=${esc(z)}` : '').filter(Boolean).join(', ');
    return titulo('Baofeng UV-32 (Austral)', `${n} canal${n === 1 ? '' : 'es'}`, boton('uv32Nuevo', 'Añadir', 'mas', 'v'))
      + `<div class="f"><div class="card" style="width:420px;padding:14px;display:flex;flex-direction:column;gap:10px;align-items:flex-start">
        ${boton('uv32Conectar', uv32Info ? 'Reconectar' : 'Conectar por el cable', 'conectar', 'v')}
        ${uv32Info ? `<p class="bien">✔ Conectada. Firmware ${esc(UV32.nombreFirmware(uv32Info))}.</p>` : '<p>Conectá la radio con el cable, prendida, en <b>TOOLS → Website link</b> (o en la pantalla de inicio, en 8.5 y más nuevo).</p>'}
        ${boton('uv32LeerTodo', 'Leer todo del handy', 'leer', '', uv32Info ? '' : 'disabled')}
        ${boton('uv32Escribir', 'Escribir en la radio', 'escribir', 'v', uv32Info && n ? '' : 'disabled')}
        ${boton('uv32Importar', 'Importar canales (.json)', 'abrir')}
        ${nombresZona ? `<p><b>Zonas:</b> ${nombresZona}</p>` : ''}
        <small>Lee y escribe la lista de canales propia del firmware WaveX en español (hasta ${UV32.CHX_MAX}), y los nombres de sus hasta ${UV32.ZN_MAX} zonas. No toca nada más de la radio.</small>
      </div><div class="card" style="flex:1">${tabla(['N.º', 'Nombre', 'Rx MHz', 'Tx MHz', 'Zona', 'Salta'], filas)}</div><div class="card lado">${ficha}</div></div>`;
  }

  // Panel compartido por las 4 páginas de Ajustes (Pantalla y sonido, Radio, Bluetooth, GPS y APRS): conectar y
  // leer/escribir son una sola lectura/escritura de toda la página de Ajustes, sin importar en cuál de las 4 estés.
  function uv32AjPanel(nombre, sub, cuerpo) {
    const w = uv32AjPalabras;
    return titulo(nombre, sub, '') + `<div class="f"><div class="card" style="width:420px;padding:14px;display:flex;flex-direction:column;gap:10px;align-items:flex-start">
      ${boton('uv32Conectar', uv32Info ? 'Reconectar' : 'Conectar por el cable', 'conectar', 'v')}
      ${uv32Info ? `<p class="bien">✔ Conectada. Firmware ${esc(UV32.nombreFirmware(uv32Info))}.</p>` : '<p>Conectá la radio con el cable, prendida, en <b>TOOLS → Website link</b> (o en la pantalla de inicio, en 8.5 y más nuevo).</p>'}
      ${boton('uv32LeerTodo', 'Leer todo del handy', 'leer', '', uv32Info ? '' : 'disabled')}
      ${boton('uv32AjEscribir', 'Escribir en la radio', 'escribir', 'v', uv32Info && w ? '' : 'disabled')}
      <small>Cada cambio se graba en una sola palabra de la página de Ajustes, la misma que usa el handy al cambiar algo en Settings: no toca canales, zonas ni el programa.</small>
    </div><div class="card" style="flex:1">${cuerpo}</div></div>`;
  }
  const uv32AjCampos = () => { const w = uv32AjPalabras; return w ? UV32.ajCampos(w) : null; };

  const SIN_LEER = '<p>Conectá la radio y apretá «Leer todo del handy» para ver su configuración.</p>';

  function verUv32Pantalla() {
    const c = uv32AjCampos();
    const cuerpo = !c ? SIN_LEER : `<div class="f grupos">
      <div class="grupo-card"><h3>Pantalla</h3>
        <div class="fila slider-row"><div class="top"><label for="c-uaBrillo">Brillo</label><span class="slider-valor" id="uaBrilloV">${c.brillo ?? 70}</span></div>
          <input type="range" id="c-uaBrillo" data-k="uaBrillo" min="5" max="100" value="${c.brillo ?? 70}" oninput="document.getElementById('uaBrilloV').textContent=this.value"></div>
        <div class="fila">${lista('Teclado al apagar', 'uaBloqueo', c.tecladoBloqueado === null ? 'auto' : (c.tecladoBloqueado ? 'si' : 'no'), [['auto', 'De fábrica'], ['si', 'Bloqueado'], ['no', 'Desbloqueado']])}</div>
        <div class="fila">${sw('Nombre del canal en letra grande', 'uaGrande', c.nombreGrande)}</div>
        <div class="fila">${sw('Unidades métricas', 'uaMetrico', c.metrico)}</div>
      </div>
      <div class="grupo-card"><h3>Sonido</h3>
        <div class="fila">${lista('Nivel de micrófono', 'uaMic', c.micNivel ?? 'auto', [['auto', 'De fábrica'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']])}</div>
        <div class="fila">${lista('Sonido', 'uaSonido', c.sonido ?? 'auto', [['auto', 'Según el chip'], [1, 'Clásico'], [2, 'Claro']])}</div>
        <div class="fila">${lista('Beep', 'uaBeep', c.beep ?? 'auto', [['auto', 'De fábrica'], [0, 'Apagado'], [1, 'Teclas'], [2, 'Hablar'], [3, 'Las dos']])}</div>
        <div class="fila">${sw('Preparado para chip 4819 (si no, Auto)', 'uaChip', c.chip4819)}</div>
      </div></div>`;
    return uv32AjPanel('Pantalla y sonido (UV-32)', 'Brillo, teclado, letra y audio del handy', cuerpo);
  }

  function verUv32Radio() {
    const c = uv32AjCampos();
    const bitsZona = []; for (let i = 1; i <= 14; i++) bitsZona.push([i, uv32Zonas[i] || ('Zona ' + (i + 1))]);
    const cuerpo = !c ? SIN_LEER : `<div class="f grupos">
      <div class="grupo-card"><h3>Canal</h3>
        <div class="fila">${sw('DCS invertido', 'uaDcsi', c.dcsInvertido)}</div>
        <div class="fila">${sw('DTMF, no recibir', 'uaDtmfRx', c.dtmfRxApagado)}</div>
        <div class="fila">${campo('ID MDC (de fábrica: 4660)', 'uaMdc', c.mdcId)}</div>
      </div>
      <div class="grupo-card"><h3>Otros</h3>
        ${c.txAncho === null ? '<p><small>Para prender o apagar la transmisión ancha desde acá hace falta <b>Austral 1.5</b> o más nuevo.</small></p>'
        : `<label class="fila destacada"><span><b>Transmisión ancha (136–174 MHz y más)</b><small>Necesaria para canales fuera de la banda de radioaficionado. Usala solo con autorización.</small></span><span class="sw"><input type="checkbox" data-k="uaTxAncho" ${c.txAncho ? 'checked' : ''}><span></span></span></label>`}
        <label class="fila destacada"><span><b>Radio FM comercial (87.5–108 MHz)</b><small>Apagarla saca el menú y el botón de la radio FM del handy.</small></span><span class="sw"><input type="checkbox" data-k="uaFmApagada" ${c.fmApagada ? 'checked' : ''}><span></span></span></label>
      </div>
      <div class="grupo-card" style="flex-basis:100%"><h3>Ocultar zona en «Todos los canales»</h3>
        <div class="chips">${bitsZona.map(([i, z]) => `<label class="chip"><input type="checkbox" data-k="${'uaZona' + i}" ${(c.zonasOcultas & (1 << i)) ? 'checked' : ''}>${esc(z)}</label>`).join('')}</div>
      </div></div>`;
    return uv32AjPanel('Radio (UV-32)', 'Lo que no es de un canal en particular', cuerpo);
  }

  function verUv32Bt() {
    const c = uv32AjCampos();
    const cuerpo = !c ? SIN_LEER : c.bluetooth === null
      ? '<div class="grupo-card" style="max-width:460px"><p>El firmware de esta radio no deja manejar el Bluetooth desde acá. Instalá <b>Austral 1.1</b> o más nuevo.</p></div>'
      : `<div class="f grupos"><div class="grupo-card" style="max-width:460px"><h3>Bluetooth</h3>
        <div class="fila">${sw('Bluetooth encendido', 'uaBt', c.bluetooth)}</div>
        <p><small>El nombre con el que la ve el teléfono se cambia desde la radio: Ajustes → Bluetooth → Nombre. Si está emparejado o buscando también se ve solo ahí.</small></p>
      </div></div>`;
    return uv32AjPanel('Bluetooth (UV-32)', 'Encender o apagar el Bluetooth del handy', cuerpo);
  }

  function verUv32Gps() {
    const c = uv32AjCampos();
    const cuerpo = !c ? SIN_LEER : `<div class="f grupos">
      <div class="grupo-card"><h3>GPS</h3>
        <div class="fila">${campo('Mi ubicación: latitud (vacío = sin fijar)', 'uaLat', c.lat ?? '')}</div>
        <div class="fila">${campo('Mi ubicación: longitud (vacío = sin fijar)', 'uaLon', c.lon ?? '')}</div>
        <div class="fila">${lista('Enviar mi posición', 'uaGpsDtmf', c.gpsPorDtmf, [[0, 'Apagado'], [1, 'Antes de hablar'], [2, 'Después de hablar'], [3, 'Cada 1 min'], [4, 'Cada 2 min'], [5, 'Cada 5 min'], [6, 'Cada 10 min'], [7, 'Cada 30 min']])}</div>
        <div class="fila">${lista('Enviarla por', 'uaPosPor', c.posicionPor, [[0, 'APRS'], [1, 'DTMF'], [2, 'APRS y DTMF']])}</div>
      </div>
      <div class="grupo-card"><h3>APRS</h3>
        <div class="fila">${campo('Frecuencia propia en MHz (vacío = usar la de la región)', 'uaAprsFreq', c.aprsFrecuenciaPropia != null ? c.aprsFrecuenciaPropia.toFixed(3) : '')}</div>
      </div></div>`;
    return uv32AjPanel('GPS y APRS (UV-32)', 'Tu posición, y cómo se manda por GPS por DTMF o por APRS', cuerpo);
  }

  function verUv32Mapas() {
    return titulo('Mapas (UV-32)', 'Tu posición y la de tus colegas, en un mapa', '') + `<div class="card centro">
      <h2>Todavía no está (próximamente)</h2>
      <p>La idea: ver tu posición (UV-32 y DM-32UV) y la de tus contactos de DTMF, acá en el CPS. En el propio UV-32, por ahora, se ven como distancia y rumbo en la pantalla de Waypoints del handy (no hay lugar en el firmware para dibujar un mapa).</p>
      </div>`;
  }

  function uv32AjPoner(k, v) {
    const w = uv32AjPalabras;
    if (!w) return;
    if (k === 'uaBrillo') {
      if (v === '') w[UV32.AJ_BRI] = 0xFFFF;
      else { const n = Number(v); if (!(n >= 5 && n <= 100)) throw new Error('Brillo inválido (5 a 100).'); w[UV32.AJ_BRI] = n; }
    } else if (k === 'uaLat' || k === 'uaLon') {
      const actual = UV32.ajCampos(w);
      const lat = k === 'uaLat' ? (v === '' ? NaN : parseFloat(v)) : actual.lat;
      const lon = k === 'uaLon' ? (v === '' ? NaN : parseFloat(v)) : actual.lon;
      if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180)) {
        w[UV32.AJ_LAT_HI] = w[UV32.AJ_LAT_LO] = w[UV32.AJ_LON_HI] = w[UV32.AJ_LON_LO] = 0xFFFF;
      } else {
        const la = Math.round(lat * 600000) + 54000000, lo = Math.round(lon * 600000) + 108000000;
        w[UV32.AJ_LAT_HI] = (la >>> 16) & 0xFFFF; w[UV32.AJ_LAT_LO] = la & 0xFFFF;
        w[UV32.AJ_LON_HI] = (lo >>> 16) & 0xFFFF; w[UV32.AJ_LON_LO] = lo & 0xFFFF;
      }
    }
    else if (k === 'uaBloqueo') w[UV32.AJ_LOCK] = v === 'si' ? 1 : v === 'no' ? 2 : 0xFFFF;
    else if (k === 'uaChip') w[UV32.AJ_CHIP] = v ? 1 : 0xFFFF;
    else if (k === 'uaMic') w[UV32.AJ_MIC] = v === 'auto' ? 0xFFFF : Number(v);
    else if (k === 'uaSonido') w[UV32.AJ_SND] = v === 'auto' ? 0xFFFF : Number(v);
    else if (k === 'uaBeep') w[UV32.AJ_BEEP] = v === 'auto' ? 0xFFFF : Number(v) + 1;
    else if (k === 'uaDcsi') w[UV32.AJ_DCSI] = v ? 2 : 0xFFFF;
    else if (k === 'uaMetrico') w[UV32.AJ_UNIT] = v ? 2 : 0xFFFF;
    else if (k === 'uaDtmfRx') w[UV32.AJ_DTRX] = v ? 2 : 0xFFFF;
    else if (k === 'uaGrande') w[UV32.AJ_BIG] = v ? 2 : 0xFFFF;
    else if (k === 'uaGpsDtmf') w[UV32.AJ_DP] = Number(v);
    else if (k === 'uaPosPor') w[UV32.AJ_PP] = Number(v);
    else if (k === 'uaBt') w[UV32.AJ_BT] = v ? 1 : 2;
    else if (k === 'uaTxAncho') w[UV32.AJ_TXW] = v ? 2 : 1;
    else if (k === 'uaMdc') { const n = Number(v); if (!(n >= 0 && n <= 0xFFFE)) throw new Error('ID MDC inválido (0 a 65534).'); w[UV32.AJ_MDC] = n; }
    else if (k.startsWith('uaZona')) {
      const i = Number(k.slice(6));
      const actual = w[UV32.AJ_ZT] === 0xFFFF ? 0 : w[UV32.AJ_ZT];
      w[UV32.AJ_ZT] = (v ? (actual | (1 << i)) : (actual & ~(1 << i))) & 0xFFFF;
    }
    else if (k === 'uaFmApagada') w[UV32.AJ_FM] = v ? 2 : 0xFFFF;
    else if (k === 'uaAprsFreq') {
      if (v === '') { w[UV32.AJ_APF_HI] = w[UV32.AJ_APF_LO] = 0xFFFF; }
      else {
        const mhz = parseFloat(v);
        if (!(mhz > 0 && mhz < 1000)) throw new Error('Frecuencia de APRS inválida.');
        const f = Math.round(mhz * 100000);
        w[UV32.AJ_APF_HI] = (f >>> 16) & 0xFFFF; w[UV32.AJ_APF_LO] = f & 0xFFFF;
      }
    }
  }

  function verUv32Dtmf() {
    const lista = uv32Contactos || [];
    const filas = lista.map((c, i) => `<tr tabindex="0" data-id="${i}" class="${i === uv32ContactoSel ? 'on' : ''}"><td>${esc(c.nombre)}</td><td>${c.id}</td><td><button data-a="uv32DtmfQuitar" data-k="${i}" aria-label="Quitar ${esc(c.nombre)}">✕</button></td></tr>`);
    const c = uv32ContactoSel !== null ? lista[uv32ContactoSel] : null;
    let ficha = '<p>Conectá la radio y apretá «Leer todo del handy», o «Añadir».</p>';
    if (c) {
      ficha = `<h3>${esc(c.nombre) || 'Contacto'}</h3><div class="g">
        ${campo('Nombre (hasta 13)', 'u32dNombre', c.nombre)}
        ${campo('ID MDC (0 a 99, el mismo que manda esa persona)', 'u32dId', c.id)}
        </div>`;
    }
    return titulo('Contactos DTMF (UV-32)', `${lista.length} contacto${lista.length === 1 ? '' : 's'}`, boton('uv32DtmfNuevo', 'Añadir', 'mas', 'v'))
      + `<div class="f"><div class="card" style="width:420px;padding:14px;display:flex;flex-direction:column;gap:10px;align-items:flex-start">
      ${boton('uv32Conectar', uv32Info ? 'Reconectar' : 'Conectar por el cable', 'conectar', 'v')}
      ${uv32Info ? `<p class="bien">✔ Conectada. Firmware ${esc(UV32.nombreFirmware(uv32Info))}.</p>` : '<p>Conectá la radio con el cable, prendida, en <b>TOOLS → Website link</b>.</p>'}
      ${boton('uv32LeerTodo', 'Leer todo del handy', 'leer', '', uv32Info ? '' : 'disabled')}
      ${boton('uv32DtmfEscribir', 'Escribir en la radio', 'escribir', 'v', uv32Info && uv32Contactos ? '' : 'disabled')}
      <small>Un colega que te manda su posición por DTMF (ID MDC) figura acá con su nombre, con distancia y rumbo en la pantalla de Waypoints del handy. Hasta ${UV32.DTC_MAX} contactos.</small>
    </div><div class="card" style="flex:1">${tabla(['Nombre', 'ID MDC', ''], filas)}</div><div class="card lado">${ficha}</div></div>`;
  }

  function uv32DtmfPoner(k, v) {
    if (uv32ContactoSel === null) return;
    const c = uv32Contactos[uv32ContactoSel];
    if (k === 'u32dNombre') c.nombre = v.slice(0, 13);
    else if (k === 'u32dId') { const n = Number(v); if (!(n >= 0 && n <= 99)) throw new Error('ID MDC inválido (0 a 99).'); c.id = n; }
  }

  // La posición que la radio tiene guardada (app GPS, P2): por el cable no hay GPS en vivo, solo esa.
  async function uv32PosRadio(canal) {
    await UV32.hola(canal);
    uv32Info = await UV32.version(canal);
    const c = UV32.ajCampos(await UV32.leerAjustes(canal));
    cerrarCapa();
    if (c.lat === null) return dialogo('La radio no tiene una posición guardada', '<p>En la radio abrí la app <b>GPS</b>, esperá a que diga <b>fix</b>, apretá <b>P2</b> y después <b>OK</b> dos veces. Volvé a <b>TOOLS → Website link</b> y probá de nuevo.</p>', [['Aceptar', 'v']]);
    uv32MiPosicion.lat = c.lat.toFixed(5); uv32MiPosicion.lon = c.lon.toFixed(5); uv32SatCalculo = null;
    uv32RepFiltrar(); pintar();
  }

  // ENACOM no autoriza (CORS) que una página lea sus archivos: la planilla se baja a mano y se elige acá.
  // La de ENACOM (.xlsx) trae todo el país, así que de ella quedan las que están a menos del radio elegido.
  function uv32RepFiltrar() {
    if (!uv32RepTodas) return;
    const { nombre, todas } = uv32RepTodas, lat = parseFloat(uv32MiPosicion.lat), lon = parseFloat(uv32MiPosicion.lon);
    const conPos = lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180, radioKm = Number(uv32RepRadioKm) || 150;
    const cercanas = conPos ? todas.repetidoras.filter((r) => ENACOM.distanciaKm(lat, lon, r.lat / 600000, r.lon / 600000) <= radioKm) : [];
    uv32RepArchivo = conPos ? `${nombre}: ${todas.repetidoras.length} repetidoras del país, ${cercanas.length} a menos de ${radioKm} km de tu posición`
      : `${nombre}: falta tu posición (latitud y longitud) para elegir las cercanas`;
    uv32RepResultado = { repetidoras: cercanas, descartadas: todas.descartadas, sinTono: todas.sinTono };
  }

  function verUv32Rep() {
    const n = uv32Repetidoras ? uv32Repetidoras.length : 0;
    const r = uv32RepResultado;
    const estadoArchivo = !uv32RepArchivo ? '<p>Todavía no elegiste la planilla.</p>' : `<p><b>${esc(uv32RepArchivo)}</b></p>`;
    const estadoParse = !r ? '' : `<p class="${r.repetidoras.length ? 'bien' : 'mal'}">${r.repetidoras.length ? '✔' : '✘'} ${r.repetidoras.length} repetidora${r.repetidoras.length === 1 ? '' : 's'} leída${r.repetidoras.length === 1 ? '' : 's'}.</p>
      ${r.descartadas.length ? `<p class="mal">✘ ${r.descartadas.length} fila${r.descartadas.length === 1 ? '' : 's'} descartada${r.descartadas.length === 1 ? '' : 's'}: ${esc(r.descartadas.slice(0, 5).map((d) => 'fila ' + d.fila + ' (' + d.motivo + ')').join(', '))}${r.descartadas.length > 5 ? '…' : ''}.</p>` : ''}
      ${r.sinTono ? `<p><small>${r.sinTono} con un tono que no es ninguno de los 50 CTCSS estándar: quedan sin tono.</small></p>` : ''}`;
    return titulo('Repetidoras (UV-32)', uv32Repetidoras ? `${n} en la radio (la última vez que se leyó o escribió)` : 'Todavía no se leyó ni se escribió la radio', '')
      + `<div class="f"><div class="card" style="width:460px;padding:14px;display:flex;flex-direction:column;gap:10px;align-items:flex-start">
      ${boton('uv32Conectar', uv32Info ? 'Reconectar' : 'Conectar por el cable', 'conectar', 'v')}
      ${uv32Info ? `<p class="bien">✔ Conectada. Firmware ${esc(UV32.nombreFirmware(uv32Info))}.</p>` : '<p>Conectá la radio con el cable, prendida, en <b>TOOLS → Website link</b>.</p>'}
      <hr style="width:100%">
      <div>1. ${boton('uv32RepElegir', 'Elegir la planilla', 'abrir')}</div>
      <small>Cualquier planilla con la frecuencia de salida, la de entrada (o el corrimiento), el tono, la señal distintiva, latitud y longitud - la misma que entrega un coordinador de repetidoras o un sitio como RepeaterBook. CSV, TSV o con punto y coma.</small>
      <hr style="width:100%">
      <div>1. <i>o</i> ${boton('uv32RepPaginaEnacom', 'Abrir la página de ENACOM', 'leer')}</div>
      <div class="g">
      ${campo('Tu posición: latitud', 'u32satLat', uv32MiPosicion.lat)}
      ${campo('Tu posición: longitud', 'u32satLon', uv32MiPosicion.lon)}
      ${lista('A menos de', 'u32repRadio', uv32RepRadioKm, [[30, '30 km'], [50, '50 km'], [100, '100 km'], [150, '150 km'], [300, '300 km'], [100000, 'todo el país']])}
      </div>
      ${boton('uv32PosRadio', 'Traer la posición de la radio', 'leer')}
      <small>Bajá de esa página el archivo de las repetidoras (.xlsx) y después elegilo arriba, en «Elegir la planilla». Es el listado oficial y gratis de "Estaciones repetidoras autorizadas" que publica ENACOM (el regulador argentino), con las de todo el país: MiHandy se queda con las que están cerca de la posición de ahí arriba. No hay una base con coordenadas para otros países: fuera de Argentina, usá la planilla.</small>
      <hr style="width:100%">
      ${estadoArchivo}${estadoParse}
      <hr style="width:100%">
      <div>2. ${boton('uv32RepEscribir', 'Escribir en la radio', 'escribir', 'v', uv32Info && r && r.repetidoras.length ? '' : 'disabled')}</div>
      <small>Reemplaza TODA la lista de repetidoras de la radio por la de la planilla (hasta ${UV32.RPX_MAX}).</small>
      </div></div>`;
  }

  function uv32AgregarSatelites(elegidos) {
    const hay = uv32Satelites.map((s) => s.nombre.toUpperCase());
    const nuevos = elegidos.filter((e) => !hay.includes(e.nombre.toUpperCase()));
    if (uv32Satelites.length + nuevos.length > UV32.SAX_SAT_MAX) throw new Error(`Entran ${UV32.SAX_SAT_MAX} satélites: tenés ${uv32Satelites.length} y elegiste ${nuevos.length}. Quitá alguno primero.`);
    for (const e of nuevos) {
      const [b, s] = e.bajada ? [e.bajada, e.subida] : e.aprsBajada ? [e.aprsBajada, e.aprsSubida] : [e.otraBajada, e.otraSubida];
      uv32Satelites.push({ nombre: e.nombre, bajada: b || 0, subida: s || 0, tono: e.tono || 0, l1: e.l1, l2: e.l2, cat: e.cat });
    }
    uv32SatCalculo = null;
  }
  function uv32AbrirCatalogo() {
    const hay = new Set(uv32Satelites.map((s) => s.nombre.toUpperCase())), marcados = new Set();
    const f = (x) => (x ? x.toFixed(3) : '—');
    const filas = CATALOGO_SAT.satelites.map((e, k) => {
      const [b, s] = e.bajada ? [e.bajada, e.subida] : e.aprsBajada ? [e.aprsBajada, e.aprsSubida] : [e.otraBajada, e.otraSubida];
      const ya = hay.has(e.nombre.toUpperCase());
      return `<tr data-t="${esc((e.nombre + ' ' + e.completo + ' ' + e.tipos.join(' ')).toLowerCase())}"><td><input type="checkbox" data-cat="${k}" ${ya ? 'checked disabled' : ''} aria-label="Elegir ${esc(e.nombre)}"></td><td><b>${esc(e.nombre)}</b>${e.completo !== e.nombre ? `<br><small>${esc(e.completo)}</small>` : ''}</td><td>${e.tipos.join(', ')}</td><td>${f(b)}</td><td>${f(s)}</td><td>${e.tono || ''}</td></tr>`;
    }).join('');
    dialogo(`Catálogo · ${CATALOGO_SAT.satelites.length} satélites`, `<p>Datos del ${CATALOGO_SAT.fecha}. Que figure no asegura que esté encendido. Los ya elegidos aparecen tildados.</p>
      <input id="buscaSatUv32" placeholder="Buscar: nombre, Voz FM, SSTV, APRS…" aria-label="Buscar satélite" style="width:100%">
      <div class="catalogo">${tabla2(['', 'Satélite', 'Sirve para', 'Bajada', 'Subida', 'Tono'], filas)}</div><p id="cuentaUv32Sat">Elegidos: ${hay.size} de ${UV32.SAX_SAT_MAX}</p>`,
    [['Cancelar', 'r'], ['Agregar elegidos', 'v', () => intentar(() => uv32AgregarSatelites([...marcados].map((k) => CATALOGO_SAT.satelites[k])))]]);
    $('.dlg').classList.add('ancho');
    $('#buscaSatUv32').oninput = (ev) => { const q = ev.target.value.toLowerCase(); document.querySelectorAll('.catalogo tbody tr').forEach((tr) => { tr.hidden = !tr.dataset.t.includes(q); }); };
    $('.catalogo').onchange = (ev) => {
      ev.stopPropagation();
      const k = Number(ev.target.dataset.cat);
      if (ev.target.checked) marcados.add(k); else marcados.delete(k);
      $('#cuentaUv32Sat').textContent = `Elegidos: ${hay.size} · nuevos: ${marcados.size} · quedan ${UV32.SAX_SAT_MAX - hay.size - marcados.size}`;
    };
  }
  function uv32AplicarTles(t) {
    intentar(() => {
      const bloques = SATUV32.leerTle(t);
      let n = 0; const faltan = [];
      for (const s of uv32Satelites) {
        const b = bloques.find((x) => x.catalogo === s.cat);
        if (!b) { faltan.push(s.nombre); continue; }
        s.l1 = b.l1; s.l2 = b.l2; n++;
      }
      uv32SatCalculo = null;
      setTimeout(() => dialogo('TLE actualizado', `<p>Se actualizaron ${n} satélite${n === 1 ? '' : 's'}.</p>${faltan.length ? `<p>Sin TLE nuevo en lo pegado: ${esc(faltan.join(', '))}.</p>` : ''}`, [['Aceptar', 'v']]), 0);
    });
  }
  function uv32PegarTle() {
    dialogo('Pegar TLE', '<p>Nombre y dos líneas por satélite (lo que entrega celestrak.org o n2yo.com).</p><textarea id="tleUv32" rows="8" style="width:100%;font:13px monospace"></textarea>', [['Cancelar', 'r'], ['Actualizar', 'v', () => uv32AplicarTles($('#tleUv32') ? $('#tleUv32').value : uv32SatPegado)]]);
    $('#tleUv32').oninput = (ev) => { uv32SatPegado = ev.target.value; };
  }
  function uv32PosPoner(k, v) {
    if (k === 'u32satLat') { uv32MiPosicion.lat = v; uv32SatCalculo = null; }
    else if (k === 'u32satLon') { uv32MiPosicion.lon = v; uv32SatCalculo = null; }
    else if (k === 'u32satAlt') { uv32MiPosicion.alt = v; uv32SatCalculo = null; }
    else if (k === 'u32satDias') { uv32SatDias = Number(v); uv32SatCalculo = null; }
    else if (k === 'u32satElevMin') { uv32SatElevMin = v; uv32SatCalculo = null; }
    else if (k === 'u32repRadio') uv32RepRadioKm = Number(v);
    uv32RepFiltrar();
  }
  function uv32Calcular() {
    intentar(() => {
      const lat = parseFloat(uv32MiPosicion.lat), lon = parseFloat(uv32MiPosicion.lon), altKm = (parseFloat(uv32MiPosicion.alt) || 0) / 1000;
      const conTle = uv32Satelites.filter((s) => s.l1 && s.l2);
      const sinTle = uv32Satelites.filter((s) => !s.l1 || !s.l2).map((s) => s.nombre);
      if (!conTle.length) throw new Error('Ninguno de los satélites elegidos tiene un TLE (traélos de nuevo del Catálogo, o pegá uno con «Pegar TLE»).');
      const r = SATUV32.calcularTodas(conTle, lat, lon, altKm, Number(uv32SatDias), Number(uv32SatElevMin) || 0);
      if (sinTle.length) r.sinPasadas = r.sinPasadas.concat(sinTle.map((n) => n + ' (sin TLE: no se escribe)'));
      uv32SatCalculo = r;
    });
  }
  function verUv32Sat() {
    const l = uv32Satelites, c = uv32SatCalculo;
    const filas = l.map((s, i) => `<tr><td>${esc(s.nombre)}</td><td>${s.bajada ? s.bajada.toFixed(3) : '—'}</td><td>${s.subida ? s.subida.toFixed(3) : '—'}</td><td>${s.tono ? s.tono.toFixed(1) : 'sin tono'}</td><td>${s.l1 ? 'sí' : '—'}</td><td><button data-a="uv32SatQuitar" data-k="${i}" aria-label="Quitar ${esc(s.nombre)}">✕</button></td></tr>`).join('');
    const resumenCalculo = !c ? '' : `<p class="${c.pases.length ? 'bien' : 'mal'}">${c.pases.length ? '✔' : '✘'} ${c.pases.length} pasada${c.pases.length === 1 ? '' : 's'} calculada${c.pases.length === 1 ? '' : 's'}, en los próximos ${uv32SatDias} día${uv32SatDias === 1 ? '' : 's'}.</p>
      ${c.sinPasadas.length ? `<p><small>Sin ninguna pasada en ese lapso: ${esc(c.sinPasadas.join(', '))}.</small></p>` : ''}
      ${c.recortadas ? `<p><small>Se recortó a las primeras ${UV32.SAX_PASADA_MAX} pasadas (es lo que entra en el bloque del handy).</small></p>` : ''}
      ${c.sinTono.length ? `<p><small>Con un tono que no es ninguno de los 50 CTCSS estándar, quedan sin tono: ${esc(c.sinTono.join(', '))}.</small></p>` : ''}`;
    return titulo('Satélites (UV-32)', `${l.length} de ${UV32.SAX_SAT_MAX} elegidos`, boton('uv32SatCatalogo', 'Catálogo', 'satelites') + boton('uv32SatPegarTle', 'Pegar TLE', 'abrir'))
      + `<div class="f"><div class="card" style="flex:1">${tabla2(['Satélite', 'Bajada MHz', 'Subida MHz', 'Tono', 'TLE', ''], filas)}${!l.length ? '<p style="padding:12px">Todavía no elegiste ningún satélite: usá «Catálogo».</p>' : ''}</div>
      <div class="card lado" style="width:380px;padding:14px;display:flex;flex-direction:column;gap:10px;align-items:flex-start">
      ${boton('uv32Conectar', uv32Info ? 'Reconectar' : 'Conectar por el cable', 'conectar', 'v')}
      ${uv32Info ? `<p class="bien">✔ Conectada. Firmware ${esc(UV32.nombreFirmware(uv32Info))}.</p>` : '<p>Conectá la radio con el cable, prendida, en <b>TOOLS → Website link</b>.</p>'}
      <hr style="width:100%">
      <div class="g">
      ${campo('Tu posición: latitud', 'u32satLat', uv32MiPosicion.lat)}
      ${campo('Tu posición: longitud', 'u32satLon', uv32MiPosicion.lon)}
      ${campo('Altura sobre el mar (m, 0 si no sabés)', 'u32satAlt', uv32MiPosicion.alt)}
      ${lista('Calcular', 'u32satDias', uv32SatDias, [[1, '1 día'], [2, '2 días'], [3, '3 días'], [5, '5 días'], [7, '7 días']])}
      ${campo('Elevación mínima (°, 0 = horizonte)', 'u32satElevMin', uv32SatElevMin)}
      </div>
      ${boton('uv32PosRadio', 'Traer la posición de la radio', 'leer')}
      <small>El TLE de cada satélite ya trae el que tenía el catálogo (de hace unos días); si tenés uno más fresco, pegalo con «Pegar TLE» antes de calcular. No hace falta internet.</small>
      <div>${boton('uv32SatCalcular', 'Calcular pasadas', 'leer', 'v', l.length ? '' : 'disabled')}</div>
      ${resumenCalculo}
      <hr style="width:100%">
      <div>${boton('uv32SatEscribir', 'Escribir en la radio', 'escribir', 'v', uv32Info && c && c.pases.length ? '' : 'disabled')}</div>
      <small><b>Esto no se verificó todavía contra un rastreador real</b> (acá no hay internet para comparar): antes de una pasada de verdad, convendría chequear un horario contra uno conocido.</small>
      </div></div>`;
  }

  function verUv32Fw() {
    const chk = (clave, etiqueta, desc) => `<label class="fila"><span><b>${etiqueta}</b><br><small style="color:var(--sub)">${desc}</small></span><span class="sw"><input type="checkbox" data-modu="${clave}" ${modulosUv32[clave] ? 'checked' : ''}><span></span></span></label>`;
    return titulo('Firmware a medida (UV-32)', 'Elegí qué lleva, antes de compilar y flashear', '') + `<div class="f modulos">
      <div class="card">
        ${chk('GAMES', 'Juegos', 'Pac-Man, Tetris, Snake, Flappy. De fábrica: apagado (ocupan el lugar que ahora usan Contactos DTMF y la posición por DTMF).')}
        ${chk('PAGER', 'Buscapersonas POCSAG', 'Recibir mensajes de paginación. De fábrica: apagado.')}
        ${chk('AU_CB', 'CB australiana', 'Canales de voz de la banda CB australiana. De fábrica: apagado.')}
      </div>
      <div class="card">
        ${chk('WIDE', 'Ancho: transmitir fuera de la banda de aficionado', 'Habilita transmitir también en 136–174, 220–260 y 400–520 MHz (no solo 144–148, 222–225 y 420–450 MHz, ni GMRS). Lo necesitás para transmitir en frecuencias de uso comercial o civil como las de CEPA o LUJAN. De fábrica: apagado — ojo, esto no elige por vos si tenés permiso para transmitir ahí.')}
        ${chk('RXLOCK', 'Bloqueado: no transmite nunca', 'Una radio solo para escuchar, sin PTT en ningún lado. De fábrica: apagado.')}
      </div>
      <div class="card cajaComando" style="flex-basis:420px;padding:9px;background:var(--campo)">
        <p><b>Compilar</b> (necesita <code>clang</code>, <code>lld</code> y <code>llvm</code>; ver <code>src/build.sh</code>)</p>
        <code id="comandoMakeUv32" style="user-select:all">${esc(comandoMakeUv32())}</code>
        <div style="margin-top:6px">${boton('uv32fwCopiar', 'Copiar comando', 'copiar', 'v')}</div>
      </div>
      <p style="flex-basis:100%;margin:0"><small style="color:var(--sub)">Pegalo en la terminal, adentro del repositorio del firmware (donde está la carpeta <code>src</code>). Da <code>src/wavex-uv32.bin</code>; para grabarlo en la radio, armá o actualizá tu copia de <code>instalar-es.html</code> con ese archivo.</small></p>
      </div>`;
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
  const sw = (etq, k, v) => `<label for="c-${k}">${etq}</label><span class="sw"><input type="checkbox" id="c-${k}" data-k="${k}" ${v ? 'checked' : ''}><span></span></span>`;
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
      return `${lista_('Modo', 'modo', c.modo, CP.MODOS.map((m) => [m, m === 'M17' || m === 'D-STAR' ? m + ' (no está en este firmware)' : m]))}
        ${campo_('Recibe (MHz)', 'rx', c.rx.toFixed(5))}${campo_('Transmite (MHz)', 'tx', c.tx.toFixed(5))}${marca_('Solo recibir', 'soloRx', c.soloRx)}
        ${lista_('Potencia', 'potencia', c.potencia, CP.POTENCIAS.map((p, i) => [i, p]))}
        ${fm ? campo_('Subtono Rx', 'tonoRx', c.tonoRx) + campo_('Subtono Tx', 'tonoTx', c.tonoTx) + lista_('Ancho', 'ancho', c.ancho, [[12.5, '12,5 kHz'], [25, '25 kHz']]) : ''}
        ${dmr ? lista_('Código de color', 'color', c.color, Array.from({ length: 16 }, (_, i) => [i, i])) + lista_('Ranura (TS)', 'ranura', c.ranura, [[1, 'TS 1'], [2, 'TS 2']])
          + lista_('Contacto', 'contacto', c.contacto, [[0, 'Ninguno'], ...contactos.map((x) => [x.i, x.nombre])]) + lista_('Lista TG', 'grupo', c.grupo, [[0, 'Ninguna'], ...grupos.map((x) => [x.i, x.nombre])]) : ''}
        ${p ? '' : lista_('Ocultar frecuencia', 'ocultarFrec', c.ocultarFrec, [[0, 'Como la zona o la radio'], [1, 'Mostrar'], [2, 'Ocultar']])}`;
  }
  function verVfo() {
    const contactos = CP.contactos(cp), grupos = CP.grupos(cp);
    const ficha = (letra, n) => `<div class="card" style="flex:1;padding:12px"><h3>VFO ${letra}</h3><div class="g">${datosCanal(CP.canal(cp, n), contactos, grupos, letra + ':')}</div></div>`;
    return titulo('VFO', 'Las dos frecuencias libres de la radio', '') + `<div class="f">${ficha('A', CP.VFO_A)}${ficha('B', CP.VFO_B)}</div>`;
  }
  function verGeneral() {
    const g = CP.general(cp), uid = P25.p25UnitId(cp), wacn = P25.p25Wacn(cp), ubi = AJ.ubicacion(cp);
    return titulo('General', 'Quién sos', '') + `<div class="f"><div class="card" style="width:460px;padding:12px"><div class="g">
      ${campo('Indicativo', 'indicativo', g.indicativo)}${campo('ID DMR', 'idDmr', g.idDmr)}
      ${campo('ID de unidad P25', 'p25UnitId', uid || '')}
      ${campo('WACN P25', 'p25Wacn', wacn || '')}
      </div>
      <p><small>ID de unidad P25: vacío usa el ID DMR. Es lo que la radio manda al transmitir en P25 (también se puede poner desde la radio, en SISTEMA → Registrarse). WACN: solo un dato de identidad; no cambia cómo engancha Capacity Plus/fase 2, que lo sigue escuchando solo del canal de control.</small></p>
      <hr style="width:100%">
      <p style="margin-bottom:4px"><b>Ubicación fija</b> <small>(para el APRS, cuando la radio no tiene señal de GPS)</small></p>
      <div class="g">
      <label for="ubiLat">Latitud</label><input id="ubiLat" placeholder="-90 a 90" value="${esc(ubi ? ubi.lat.toFixed(5) : '')}">
      <label for="ubiLon">Longitud</label><input id="ubiLon" placeholder="-180 a 180" value="${esc(ubi ? ubi.lon.toFixed(5) : '')}">
      </div>
      <div style="display:flex;gap:8px;margin-top:10px">${boton('ubiAqui', 'Usar mi ubicación', 'ubicacion')}${boton('ubiGuardar', 'Guardar', 'guardar', 'v')}${boton('ubiBorrar', 'Borrar', 'quitar', '', ubi ? '' : 'disabled')}</div>
      <p><small>Mientras la radio no tenga una posición de GPS en vivo, el APRS manda esta ubicación fija (si el canal de APRS no tiene la suya propia cargada, en «SISTEMA → APRS → Posición fija» de la radio). «Usar mi ubicación» la toma del navegador (pide permiso la primera vez); después completá los dos campos a mano si hace falta y apretá «Guardar» (no se guarda solo, como en el resto de esta pantalla).</small></p>
      </div>${tarjetaImagen()}</div>`;
  }
  function verClaveAdp() {
    const k = P25.claveAdp(cp);
    return titulo('Clave ADP (P25)', 'Para escuchar voz cifrada con ADP', '') + `<div class="f"><div class="card" style="width:480px;padding:12px">
      <p>${k ? `<span class="bien">✔ Hay una clave guardada</span> (ID ${k.keyId}, ${k.clave})` : 'Todavía no hay ninguna clave guardada.'}</p>
      <div class="g">
      <label for="adpKeyId">ID de la clave</label><input id="adpKeyId" placeholder="0 a 65535" value="${esc(k ? k.keyId : '')}">
      <label for="adpClave">Clave (5 bytes, en hex)</label><input id="adpClave" placeholder="Ej: A1B2C3D4E5" value="${esc(k ? k.clave : '')}">
      </div>
      <div style="display:flex;gap:8px;margin-top:10px">${boton('claveAdpGuardar', 'Guardar', 'guardar', 'v')}${boton('claveAdpBorrar', 'Borrar clave', 'quitar', '', k ? '' : 'disabled')}</div>
      <p><small>Es la misma clave y el mismo ID que usan los demás radios del grupo. Completá los dos campos y apretá «Guardar» (no se guarda solo al salir del campo, como en «General»). Sin ella, una llamada cifrada con ADP se escucha muda, igual que ahora.</small></p>
      </div></div>`;
  }
  function verSoloRx() {
    const l = P25.p25SoloRx(cp), contactos = CP.contactos(cp);
    const nombreDe = (v) => { const c = contactos.find((x) => x.id === v); return c ? esc(c.nombre) : '<span style="color:var(--sub)">—</span>'; };
    const filas = l.map((e, i) => `<tr><td><span class="tag">${e.esId ? 'ID' : 'TG'}</span></td><td>${e.valor}</td><td>${nombreDe(e.valor)}</td>
      <td style="text-align:right">${boton('soloRxMenos', 'Quitar', 'quitar', '', `data-k="${i}"`)}</td></tr>`);
    return titulo('Solo Rx (P25)', `${l.length} de ${P25.RXONLY_MAX}`, '') + `<div class="f"><div class="card" style="flex:1;padding:12px">
      <div class="enc"><select id="soloRxTipo"><option value="0">Talk group</option><option value="1">ID de unidad</option></select>
      <input id="soloRxValor" placeholder="Número" aria-label="Número" style="flex:2">${boton('soloRxMas', 'Agregar', 'mas', 'v')}</div>
      <p><small>Un TG o ID acá se puede seguir escuchando, pero la radio no transmite hacia él: bloquea el PTT en vez de dejarlo salir por error (eso vale para talk groups; P25 solo transmite a grupos acá, nunca a una unidad). También se puede agregar uno nuevo desde la radio, al escucharlo.</small></p>
      ${tabla(['Tipo', 'Número', 'Nombre (si hay contacto)'], filas.length ? filas : ['<tr><td colspan="4">Ninguno todavía.</td></tr>'])}
      </div></div>`;
  }
  function verAjustes() {
    const v = AJ.ajustes(cp);
    if (!v) return titulo('Ajustes de radio', '', '') + '<div class="card" style="padding:12px">Este archivo no tiene ajustes de radio. Leé la radio para verlos.</div>';
    const control = ([k, etq, , pos, ops]) => (typeof pos !== 'number' ? marca(etq, k, v[k]) : Array.isArray(ops[0])
      ? lista(etq, k, v[k], ops.some((o) => o[0] === v[k]) ? ops : [[v[k], 'Valor ' + v[k]], ...ops]) : campo(etq, k, v[k]));
    const grupos = [...new Set(AJ.CAMPOS.map((c) => c[2]))];
    const fmFila = `<label class="fila destacada"><span><b>Radio FM comercial (87,5–108 MHz)</b><small>Bloqueada para siempre, ni desde el menú de la radio se puede prender.</small></span><span class="sw"><input type="checkbox" data-k="dmFmBloqueada" ${AJ.fmBloqueada(cp) ? 'checked' : ''}><span></span></span></label>`;
    return titulo('Ajustes de radio', 'Se guardan en el archivo', '') + `<div class="f ajustes">${grupos.map((g) => `<div class="card"><h3>${g}</h3><div class="g">${AJ.CAMPOS.filter((c) => c[2] === g).map(control).join('')}${g === 'Radio' ? fmFila : ''}</div></div>`).join('')}</div>`;
  }
  const PANTALLA_ATAJO = { canal: 'Canal', vfo: 'VFO', ambas: 'Canal y VFO', bloqueado: 'Teclado bloqueado' };
  const nombreAtajo = (a) => IDIOMA_ES.strings[a.textId] || a.textId;
  const teclaAtajo = (a) => (a.tecla === AJ.SIN_TECLA ? 'Ninguna' : AJ.TECLAS[a.tecla] + (a.sk1 ? ' + SK1' : '') + (a.sk2 ? ' + SK2' : '') + (a.mantener ? ' (mantenida)' : ''));
  function verAtajos() {
    const l = AJ.atajos(cp);
    if (!l.some((a) => a.n === sel)) sel = l[0].n;
    const a = l.find((x) => x.n === sel);
    const filas = l.map((x) => fila(x.n, [esc(nombreAtajo(x)), PANTALLA_ATAJO[x.pantalla], esc(teclaAtajo(x)), x.porDefecto ? 'De fábrica' : 'Cambiado']));
    const opsTeclas = AJ.TECLAS.map((t, i) => [i, t]).concat([[AJ.SIN_TECLA, 'Ninguna']]);
    const ficha = `<h3>${esc(nombreAtajo(a))}</h3><p>Pantalla: ${PANTALLA_ATAJO[a.pantalla]}.</p>
      <div class="g">${lista('Tecla', 'tecla', a.tecla, opsTeclas)}${marca('Con SK1', 'sk1', a.sk1)}${marca('Con SK2', 'sk2', a.sk2)}${marca('Mantenida (pulsación larga)', 'mantener', a.mantener)}</div>
      ${a.porDefecto ? '<p><small>De fábrica.</small></p>' : boton('restaurarAtajo', 'Restaurar de fábrica', 'quitar', '', `data-k="${a.n}"`)}`;
    return titulo('Atajos de teclado', `${l.length} acciones`, boton('restaurarAtajos', 'Restaurar todos', 'quitar'))
      + `<div class="f"><div class="card" style="flex:1">${tabla(['Acción', 'Pantalla', 'Tecla', 'Estado'], filas)}</div><div class="card lado">${ficha}</div></div>`;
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
  function tarjetaFondos() {
    return `<div class="card" style="width:460px;padding:12px"><h3>Fondos de regalo</h3><p>Se usan como imagen de inicio, igual que una foto propia.</p>
      <div class="fondos">${FONDOS.map((f, i) => `<div class="fondo"><canvas id="fondo${i}" width="240" height="320"></canvas>${boton('usarFondo', 'Usar', 'abrir', '', `data-k="${i}"`)}</div>`).join('')}</div>
      <p><small>De LU3EEW, del firmware Peperina Reloaded.</small></p></div>`;
  }
  function dibujarFondos() {
    FONDOS.forEach((f, i) => { const l = $('#fondo' + i); if (l) l.getContext('2d').putImageData(new ImageData(Imagen.aRgba(f.datos), 240, 320), 0, 0); });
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
  // Una zona «T3 …» o «CAP …» es un sistema troncalizado que el handy solo escucha: qué lee de cada canal
  function ayudaSistema(z) {
    const cap = /^cap /i.test(z.nombre);
    if (!cap && !/^t3 /i.test(z.nombre)) return '';
    const filas = z.canales.map((n, k) => {
      const c = CP.canal(cp, n), num = /(\d+)\s*$/.exec(c.nombre), lcn = num && Number(num[1]) >= 1 && Number(num[1]) <= 4095 ? Number(num[1]) : k + 1;
      const falla = c.modo !== 'DMR' ? 'No es DMR: se ignora' : cap && lcn > 8 ? 'Número mayor que 8' : k >= 16 ? 'Pasa de 16: se ignora' : '';
      return `<tr><td>${esc(c.nombre)}</td><td>${falla || (!cap && /^cc/i.test(c.nombre) ? 'Control · ' : '') + 'n.º ' + lcn}</td></tr>`;
    });
    return `<div class="sistema"><h3>${cap ? 'Capacity Plus' : 'DMR Tier III'}: solo escucha</h3>
      <p>${cap ? 'Un canal por repetidora, con su número (1 a 8) al final del nombre. Solo en el firmware de uso propio.' : 'Los canales que empiezan con «CC» son de control. El número al final del nombre es el canal lógico.'}</p>
      <p>Grupos: el contacto y la Lista TG del canal elegido en el handy. Sin ninguno, todos.</p>
      ${filas.length ? tabla2(['Canal', 'El handy lo toma como'], filas.join('')) : ''}</div>`;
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
      medio = `<div class="card" style="flex:1"><div class="enc"><input id="c-nombre" data-k="nombre" value="${esc(z.nombre)}" aria-label="Nombre"><small>${z[clave].length}/${maximo}</small></div>
        ${t === 'Zonas' ? lista('Ocultar frecuencia', 'ocultarFrec', z.ocultarFrec, [[0, 'Como la radio'], [1, 'Mostrar'], [2, 'Ocultar']]) : ''}
        ${clave === 'canales' ? ayudaSistema(z) : ''}<table><tbody>${dentro.join('')}</tbody></table></div>
        <div class="card" style="flex:1"><div class="enc">${lupa()}</div><table><thead><tr><th>Para agregar</th><th></th></tr></thead><tbody>${fuera.join('')}</tbody></table></div>`;
    }
    return titulo(t, `${todos.length}` + (t === 'Zonas' ? ` · hasta ${maximo} canales cada una` : ''), (t === 'Zonas' && maximo === 16 ? boton('ampliar', 'Ampliar a 80 canales', 'mas') : '') + (t === 'Zonas' ? boton('zonaDatos', 'Zona de datos', 'mas') : '') + boton('nuevo', 'Añadir', 'mas', 'v')) + `<div class="f"><div class="card col">${tabla(['Nombre', clave === 'canales' ? 'Canales' : 'Contactos'], filas)}</div>${medio}</div>`;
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
    if (['vfo', 'general', 'ajustes', 'claveAdp', 'soloRx', 'atajos', 'escaneo', 'depuracion', 'mensajes', 'satelites', 'temas', 'mapas', 'ids', 'idiomas', 'firmware', 'modulos', 'uv32'].includes(sec)) return;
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
    if (radioElegida === null) {
      $('header').innerHTML = `${LOGO}<b>MiHandy</b><span class="sp"></span>${boton('ayuda', 'Ayuda', 'ayuda')}`;
      $('nav').innerHTML = '';
      $('main').innerHTML = verElegirRadio();
      $('footer').innerHTML = `<span>Elegí tu radio para empezar</span><span id="aviso" role="alert"></span><span class="sp"></span><span>Versión ${VERSION} de prueba</span>`;
      return;
    }
    const cambiarBtn = boton('cambiarRadio', 'Cambiar de radio', 'cambiar');
    $('header').innerHTML = `${LOGO}<b>MiHandy</b>${radioElegida === 'uv32' ? '<small>Baofeng UV-32</small>' : `${boton('leer', 'Leer de la radio', 'leer')}${boton('csv', 'CSV', 'csv', '', cp ? '' : 'disabled')}${boton('escribir', 'Escribir en la radio', 'escribir', '', cp ? '' : 'disabled')}${boton('abrir', 'Abrir', 'abrir', cp ? '' : 'p')}${boton('guardar', 'Guardar', 'guardar', cp ? 'p' : '', cp ? '' : 'disabled')}`}<span class="sp"></span>${cambiarBtn}${boton('ayuda', 'Ayuda', 'ayuda')}`;
    const menuActual = radioElegida === 'uv32' ? MENU_UV32 : MENU_DM32UV;
    $('nav').innerHTML = menuActual.map(([g, l]) => `<h4>${g}</h4>` + l.map(([k, t]) => `<button data-sec="${k}" class="${k === sec ? 'on' : ''}" ${cp || SIN_CODEPLUG.includes(k) ? '' : 'disabled'}>${ico(k)}${t}</button>`).join('')).join('');
    if (sec === 'uv32') $('main').innerHTML = verUv32();
    else if (sec === 'uv32pant') $('main').innerHTML = verUv32Pantalla();
    else if (sec === 'uv32radio') $('main').innerHTML = verUv32Radio();
    else if (sec === 'uv32bt') $('main').innerHTML = verUv32Bt();
    else if (sec === 'uv32gps') $('main').innerHTML = verUv32Gps();
    else if (sec === 'uv32dtmf') $('main').innerHTML = verUv32Dtmf();
    else if (sec === 'uv32mapas') $('main').innerHTML = verUv32Mapas();
    else if (sec === 'uv32rep') $('main').innerHTML = verUv32Rep();
    else if (sec === 'uv32sat') $('main').innerHTML = verUv32Sat();
    else if (sec === 'uv32fw') $('main').innerHTML = verUv32Fw();
    else if (sec === 'uv32fwi') $('main').innerHTML = verUv32Fwi();
    else if (!cp) $('main').innerHTML = `<div class="card centro"><h2>Bienvenido a MiHandy</h2><p>Leé tu radio, o abrí un archivo (.opendmr) o soltalo acá.</p>${boton('leer', 'Leer de la radio', 'leer')}${boton('abrir', 'Abrir archivo', 'abrir', 'p')}<p>Esta versión de prueba lee la radio y escribe tus cambios.</p></div>`;
    else if (sec === 'canales') $('main').innerHTML = verCanales();
    else if (sec === 'contactos') $('main').innerHTML = verContactos();
    else if (sec === 'vfo') $('main').innerHTML = verVfo();
    else if (sec === 'aprs') $('main').innerHTML = verAprs();
    else if (sec === 'general') { $('main').innerHTML = verGeneral(); dibujarImagen(); }
    else if (sec === 'ajustes') $('main').innerHTML = verAjustes();
    else if (sec === 'claveAdp') $('main').innerHTML = verClaveAdp();
    else if (sec === 'soloRx') $('main').innerHTML = verSoloRx();
    else if (sec === 'atajos') $('main').innerHTML = verAtajos();
    else if (sec === 'escaneo') $('main').innerHTML = verEscaneo();
    else if (sec === 'depuracion') $('main').innerHTML = verDepuracion();
    else if (sec === 'mensajes') $('main').innerHTML = verMensajes();
    else if (sec === 'satelites') $('main').innerHTML = verSatelites();
    else if (sec === 'temas') { $('main').innerHTML = verTemas(); dibujarFondos(); }
    else if (sec === 'mapas') { $('main').innerHTML = verMapas(); armarMapas(); }
    else if (sec === 'ids') $('main').innerHTML = verIds();
    else if (sec === 'idiomas') $('main').innerHTML = verIdiomas();
    else if (sec === 'modulos') $('main').innerHTML = verModulos();
    else if (sec === 'firmware') $('main').innerHTML = verFirmware();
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
    if (tr) { if (sec === 'uv32') uv32Sel = Number(tr.dataset.id); else if (sec === 'uv32dtmf') uv32ContactoSel = Number(tr.dataset.id); else sel = Number(tr.dataset.id); }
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
    else if (a === 'modulosCopiar') navigator.clipboard.writeText(comandoMake()).catch(() => dialogo('Copialo a mano', `<p><code>${esc(comandoMake())}</code></p>`, [['Cerrar', 'r']]));
    else if (a === 'modulosCopiarInstalador') { const c = comandoInstalador('tools/toolchain/instalar.sh'); navigator.clipboard.writeText(c).catch(() => dialogo('Copialo a mano', `<p><code>${esc(c)}</code></p>`, [['Cerrar', 'r']])); }
    else if (a === 'uv32fwCopiar') navigator.clipboard.writeText(comandoMakeUv32()).catch(() => dialogo('Copialo a mano', `<p><code>${esc(comandoMakeUv32())}</code></p>`, [['Cerrar', 'r']]));
    else if (a === 'elegirDm32uv') { radioElegida = 'dm32uv'; try { localStorage.setItem('mihandy_radio', 'dm32uv'); } catch (e) {} if (sec.startsWith('uv32')) sec = 'canales'; pintar(); }
    else if (a === 'elegirUv32') { radioElegida = 'uv32'; try { localStorage.setItem('mihandy_radio', 'uv32'); } catch (e) {} sec = 'uv32'; pintar(); }
    else if (a === 'cambiarRadio') { radioElegida = null; try { localStorage.removeItem('mihandy_radio'); } catch (e) {} pintar(); }
    else if (a === 'uv32Conectar') conUv32('Conectando…', uv32Conectar);
    else if (a === 'uv32LeerTodo') conUv32('Leyendo todo…', uv32LeerTodo);
    else if (a === 'uv32Escribir') dialogo('¿Escribir estos canales en la radio?', `<p>Se van a grabar ${uv32Lista.length} canal${uv32Lista.length === 1 ? '' : 'es'}. No apagues la radio ni saques el cable mientras tanto.</p>`, [['Cancelar', 'r'], ['Escribir', 'v', () => conUv32('Escribiendo canales…', uv32EscribirCanales)]]);
    else if (a === 'uv32AjEscribir') dialogo('¿Escribir estos ajustes en la radio?', '<p>La radio se va a reiniciar sola al terminar. No la apagues ni saques el cable mientras tanto.</p>', [['Cancelar', 'r'], ['Escribir', 'v', () => conUv32('Escribiendo ajustes…', uv32EscribirAjustes)]]);
    else if (a === 'uv32Nuevo') { if (uv32Lista.length >= UV32.CHX_MAX) return avisar('Ya hay ' + UV32.CHX_MAX + ' canales: el máximo del handy.'); uv32Lista.push({ f: 14600000, shift: 0, num: 0, dcs: 0, tone: 0, flags: 0, nombre: 'NUEVO', zona: 0, mp: 0 }); uv32Sel = uv32Lista.length - 1; pintar(); }
    else if (a === 'uv32Quitar') { uv32Lista.splice(k, 1); if (uv32Sel === k) uv32Sel = uv32Lista.length ? Math.min(k, uv32Lista.length - 1) : null; else if (uv32Sel > k) uv32Sel--; pintar(); }
    else if (a === 'uv32Importar') $('#archivoUv32').click();
    else if (a === 'uv32DtmfEscribir') dialogo('¿Escribir estos contactos en la radio?', `<p>Se van a grabar ${(uv32Contactos || []).length} contacto${(uv32Contactos || []).length === 1 ? '' : 's'}. No apagues la radio ni saques el cable mientras tanto.</p>`, [['Cancelar', 'r'], ['Escribir', 'v', () => conUv32('Escribiendo contactos…', uv32EscribirContactos)]]);
    else if (a === 'uv32DtmfNuevo') { if (!uv32Contactos) uv32Contactos = []; if (uv32Contactos.length >= UV32.DTC_MAX) return avisar('Ya hay ' + UV32.DTC_MAX + ' contactos: el máximo del handy.'); uv32Contactos.push({ id: 0, nombre: 'Nuevo' }); uv32ContactoSel = uv32Contactos.length - 1; pintar(); }
    else if (a === 'uv32DtmfQuitar') { uv32Contactos.splice(k, 1); if (uv32ContactoSel === k) uv32ContactoSel = uv32Contactos.length ? Math.min(k, uv32Contactos.length - 1) : null; else if (uv32ContactoSel > k) uv32ContactoSel--; pintar(); }
    else if (a === 'uv32PosRadio') conUv32('Leyendo la posición…', uv32PosRadio);
    else if (a === 'uv32RepElegir') $('#archivoRepetidorasUv32').click();
    else if (a === 'uv32RepPaginaEnacom') window.open('https://www.enacom.gob.ar/estaciones-repetidoras-autorizadas_p319', '_blank', 'noopener');
    else if (a === 'uv32RepEscribir') dialogo('¿Escribir estas repetidoras en la radio?', `<p>Van a reemplazar TODA la lista de repetidoras que tenga la radio (quedan ${uv32RepResultado.repetidoras.length}). No apagues la radio ni saques el cable mientras tanto.</p>`, [['Cancelar', 'r'], ['Escribir', 'v', () => conUv32('Escribiendo repetidoras…', uv32EscribirRepetidoras)]]);
    else if (a === 'uv32SatCatalogo') uv32AbrirCatalogo();
    else if (a === 'uv32SatPegarTle') uv32PegarTle();
    else if (a === 'uv32SatCalcular') uv32Calcular();
    else if (a === 'uv32SatEscribir') dialogo('¿Escribir estos satélites y pasadas en la radio?', `<p>Van a reemplazar TODOS los satélites y pasadas que tenga la radio (quedan ${uv32SatCalculo.satelites.length} satélites y ${uv32SatCalculo.pases.length} pasadas). No apagues la radio ni saques el cable mientras tanto.</p>`, [['Cancelar', 'r'], ['Escribir', 'v', () => conUv32('Escribiendo satélites…', uv32EscribirSatelites)]]);
    else if (a === 'uv32SatQuitar') { uv32Satelites.splice(k, 1); uv32SatCalculo = null; pintar(); }
    else if (a === 'firmwareElegir') $('#archivoFirmware').click();
    else if (a === 'firmwareElegirDatos') $('#archivoFirmwareDatos').click();
    else if (a === 'firmwareVerificar') conBootloader(verificarCompatibilidad);
    else if (a === 'firmwareEscribir') dialogo('¿Instalar este firmware?', `<p><b>${esc(firmwareArchivo.nombre)}</b>${firmwareDatos ? ` + <b>${esc(firmwareDatos.nombre)}</b>` : ' (sin los datos: sin letras con tilde ni voz digital)'} en el handy. Puede tardar varios minutos.</p><p>No apagues la radio ni saques el cable mientras tanto.</p>`, [['Cancelar', 'r'], ['Instalar', 'v', () => conActualizador(instalarFirmware)]]);
    else if (a === 'uv32fwiElegir') $('#archivoFirmwareUv32').click();
    else if (a === 'uv32fwiEscribir') dialogo('¿Instalar este firmware?', `<p><b>${esc(uv32FwArchivo.nombre)}</b> en el handy. Puede tardar varios minutos.</p><p><b>Recién ahora</b> apagá la radio, esperá dos segundos y volvé a prenderla normal (sin botones), y dejala así hasta que termine.</p>`, [['Cancelar', 'r'], ['Instalar', 'v', () => conUv32Fwi(uv32InstalarFirmware)]]);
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
    else if (a === 'zonaDatos') intentar(() => { sel = CP.zonaDatos(cp); });
    else if (a === 'regLeer') bajarRegistros();
    else if (a === 'regGuardar') bajar(registros, 'registros-radio.txt');
    else if (a === 'abrir') $('#archivo').click();
    else if (a === 'guardar') guardarArchivo();
    else if (a === 'ayuda') dialogo('Ayuda · MiHandy ' + VERSION, '<p>0. Al entrar, elegí con qué radio vas a trabajar (DM-32UV o Baofeng UV-32): el menú de la izquierda muestra solo lo de esa radio. «Cambiar de radio», arriba a la derecha, vuelve a preguntar sin perder lo que tenías cargado.</p><p>1. <b>Leer de la radio</b> (prendida, con el cable) o <b>Abrir</b> un archivo .opendmr (Ctrl+O).</p><p>2. Elegí una fila y cambiá los datos a la derecha. Clic derecho: más opciones.</p><p>3. <b>Guardar</b> (Ctrl+S): crea un archivo nuevo; el original no se toca.</p><p>4. <b>Escribir en la radio</b>: manda solo lo que cambiaste desde que la leíste, con copia previa.</p><p><b>Zonas:</b> «Zona de datos» crea los canales de ACARS y VDL2 (solo reciben). En el handy: Menú → Recibir datos. Una zona llamada «T3 …» o «CAP …» es un sistema troncalizado, solo para escuchar.</p><p><b>Solo desde el handy:</b> mensajes APRS, indicativo y ruta APRS.</p><p><b>CSV:</b> importa o exporta planillas. <b>General:</b> imagen de inicio, y una ubicación fija para el APRS si la radio no tiene señal de GPS («Usar mi ubicación» la toma del navegador). <b>Ajustes de radio:</b> pantalla, sonido, radio y energía. <b>Atajos de teclado:</b> qué hace cada tecla (y combinación con SK1/SK2), igual que Opciones → Teclado en el handy, pero más cómodo. <b>Escaneo:</b> frecuencias a saltear. <b>Depuración:</b> fallas anotadas por la radio. <b>Mensajes:</b> frases rápidas. <b>Satélites:</b> frecuencias y órbitas (internet). <b>Temas:</b> colores de la pantalla, y fondos de regalo para la imagen de inicio. <b>Idiomas:</b> instalá el español y elegilo en el menú del handy. <b>IDs DMR:</b> descargá user.csv de radioid.net, elegilo, filtrá por país y grabá. <b>Mapas:</b> arrastrá hasta tu zona, «Preparar» y «Grabar en el handy» (se consultan OpenStreetMap, Esri y Amazon). <b>Baofeng UV-32:</b> es otra radio (con el firmware propio en español) y no usa el .opendmr: conectala por el cable para leer o armar su lista de canales. «Importar canales (.json)» arma de una la lista desde un archivo con zonas, y queda lista para escribir. En «Pantalla y sonido», «Radio», «Bluetooth» y «GPS y APRS» se ve y se cambia la configuración del handy (lo mismo que su menú Settings, repartido en esas secciones): leé primero (en cualquiera de las cuatro, es la misma lectura), cambiá lo que quieras y «Escribir en la radio» manda solo lo que cambiaste; la radio se reinicia sola para que valga. «Contactos DTMF» guarda nombre e ID de tus colegas: cuando uno manda su posición por DTMF, el handy muestra su nombre con distancia y rumbo en Waypoints. «Mapas» todavía no tiene nada (próximamente). En «Firmware a medida» se eligen las banderas propias de ese firmware (juegos, buscapersonas, CB australiana, transmitir fuera de la banda de aficionado, bloqueado) antes de compilar; no compila desde acá, solo arma el comando. «Instalar firmware» graba el archivo ya compilado (<code>wavex-uv32.bin</code>) directo en el handy por el cable, hablando con el cargador de fábrica del chip (nunca con lo que esté corriendo): elegí el archivo, fijate que diga que parece un firmware de UV-32, recién ahí apagá la radio y volvé a prenderla normal, y apretá «Escribir en la radio». A diferencia del DM-32UV, este cargador no sabe leer nada de la radio, así que no hay forma de confirmar el modelo de antemano. <b>Repetidoras</b> arma la lista de REPEAT desde cualquier planilla CSV o TSV con frecuencia de salida, entrada (o corrimiento), tono, señal distintiva, latitud y longitud, y la escribe entera en la radio; «Bajar de ENACOM» trae de internet el listado oficial de todo el país y se queda con las cercanas a tu posición, sin planilla. <b>Satélites</b> elige hasta 16 del Catálogo (o les actualiza el TLE con «Pegar TLE», sin internet), calcula las pasadas para tu posición con «Calcular pasadas» y las escribe en la radio para la app SAT; es un cálculo propio simplificado, no el sitio wavexradio.com, así que antes de una pasada real conviene chequear un horario contra algún rastreador conocido.</p><p><b>Desarrolla:</b> Pablo Martínez<br>Esta app fue creada con la ayuda de Claude (Anthropic).</p><p>No es un producto oficial de Baofeng ni de OpenDMR.</p>', [['Aceptar', 'v']]);
    else if (a === 'nuevo') nuevo();
    else if (a === 'fotoElegir') $('#foto').click();
    else if (a === 'fotoQuitar') intentar(() => AJ.quitarImagen(cp));
    else if (a === 'usarFondo') intentar(() => AJ.ponerImagen(cp, FONDOS[Number(k)].datos));
    else if (a === 'saltoMas') intentar(() => AJ.agregarSalto(cp, $('#salto').value));
    else if (a === 'saltoMenos') intentar(() => AJ.quitarSalto(cp, k));
    else if (a === 'soloRxMas') intentar(() => P25.agregarSoloRx(cp, $('#soloRxTipo').value === '1', $('#soloRxValor').value));
    else if (a === 'soloRxMenos') intentar(() => P25.quitarSoloRx(cp, Number(k)));
    else if (a === 'claveAdpGuardar') intentar(() => P25.ponerClaveAdp(cp, $('#adpKeyId').value, $('#adpClave').value));
    else if (a === 'claveAdpBorrar') intentar(() => P25.ponerClaveAdp(cp, '', ''));
    else if (a === 'ubiAqui') {
      if (!navigator.geolocation) { avisar('Este navegador no da la ubicación.'); return; }
      avisar('Pidiendo la ubicación…');
      navigator.geolocation.getCurrentPosition(
        (pos) => { $('#ubiLat').value = pos.coords.latitude.toFixed(5); $('#ubiLon').value = pos.coords.longitude.toFixed(5); avisar(''); },
        (err) => avisar('No se pudo obtener la ubicación: ' + err.message),
        { enableHighAccuracy: true, timeout: 10000 },
      );
    }
    else if (a === 'ubiGuardar') intentar(() => AJ.ponerUbicacion(cp, $('#ubiLat').value, $('#ubiLon').value));
    else if (a === 'ubiBorrar') intentar(() => AJ.ponerUbicacion(cp, '', ''));
    else if (a === 'restaurarAtajo') intentar(() => AJ.restaurarAtajo(cp, k));
    else if (a === 'restaurarAtajos') confirmar('¿Restaurar todos los atajos de teclado?', 'Vuelven a ser los de fábrica.', () => AJ.restaurarAtajos(cp));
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
      if (e.files[0]) e.files[0].text().then((t) => { const doc = JSON.parse(t); IDIOMAS.armar(doc);
        // el navegador solo abre el cable desde un clic: elegir el archivo no cuenta
        dialogo('¿Instalar en el handy?', `<p>Idioma <b>${esc(doc.name)}</b>. El handy tiene que estar prendido y con el cable puesto.</p>`, [['Cancelar', 'r'], ['Instalar', 'v', () => conRadio('Instalando…', (c) => instalarIdioma(c, doc))]]); }).catch(() => dialogo('No se pudo abrir', '<p>Ese archivo no es un idioma de OpenDMR.</p>', [['Cerrar', 'r']])).finally(() => { e.value = ''; });
      return;
    }
    if (e.id === 'foto') { if (e.files[0]) elegirImagen(e.files[0]); e.value = ''; return; }
    if (e.id === 'archivoUv32') {
      if (e.files[0]) e.files[0].text().then((t) => {
        const doc = JSON.parse(t);
        const { zonas, canales } = uv32DesdeJson(doc);
        uv32Lista = uv32Lista.concat(canales);
        if (zonas.length) uv32Zonas = zonas;
        uv32Sel = uv32Lista.length ? uv32Lista.length - canales.length : null;
        pintar();
        dialogo('✔ Canales importados', `<p>${canales.length} canal${canales.length === 1 ? '' : 'es'} agregados${zonas.length ? ' en ' + zonas.length + ' zona' + (zonas.length === 1 ? '' : 's') + ' (' + zonas.join(', ') + ')' : ''}.</p><p>Conectá la radio y apretá «Escribir en la radio» para grabarlos.</p>`, [['Aceptar', 'v']]);
      }).catch((err) => dialogo('No se pudo importar', `<p>${esc(err.message || 'Ese archivo no tiene el formato esperado (zonas y canales).')}</p>`, [['Cerrar', 'r']])).finally(() => { e.value = ''; });
      return;
    }
    if (e.dataset.mod) {
      const clave = e.dataset.mod, val = e.checked;
      if (clave === 'JUEGOS' && val && !JUEGOS_LISTA.some((j) => modulos[j])) modulos.SNAKE = true; // por defecto, al menos uno
      if (JUEGOS_LISTA.includes(clave) && !val && modulos.JUEGOS && !JUEGOS_LISTA.some((j) => j !== clave && modulos[j])) {
        avisar('Dejá al menos un juego tildado, o apagá «Juegos».'); pintar(); return;
      }
      avisar(''); modulos[clave] = val; pintar(); return;
    }
    if (e.dataset.modu) { modulosUv32[e.dataset.modu] = e.checked; pintar(); return; }
    if (e.id === 'archivoFirmware') {
      const f = e.files[0]; // guardado antes: e.value = '' más abajo vacía e.files, así que leerlo en el .then() daba undefined
      if (f) f.arrayBuffer().then((buf) => { firmwareArchivo = { nombre: f.name, bytes: new Uint8Array(buf) }; firmwareResultado = null; pintar(); });
      e.value = ''; return;
    }
    if (e.id === 'archivoFirmwareDatos') {
      const f = e.files[0];
      if (f) f.arrayBuffer().then((buf) => { firmwareDatos = { nombre: f.name, bytes: new Uint8Array(buf) }; pintar(); });
      e.value = ''; return;
    }
    if (e.id === 'archivoFirmwareUv32') {
      const f = e.files[0];
      if (f) f.arrayBuffer().then((buf) => {
        const bytes = new Uint8Array(buf);
        uv32FwArchivo = { nombre: f.name, bytes };
        uv32FwResultado = UV32Firmware.validarImagen(bytes);  // archivo, sin tocar la radio: se sabe al toque
        pintar();
      });
      e.value = ''; return;
    }
    if (e.id === 'archivoRepetidorasUv32') {
      const f = e.files[0];
      const xlsx = f && /\.xlsx$/i.test(f.name);
      if (f) (xlsx ? f.arrayBuffer().then((x) => ENACOM.leerXlsx(new Uint8Array(x))) : f.text()).then((t) => {
        const todas = REPUV32.leer(t);
        if (xlsx) { uv32RepTodas = { nombre: f.name, todas }; uv32RepFiltrar(); }
        else { uv32RepTodas = null; uv32RepArchivo = f.name; uv32RepResultado = todas; }
        pintar();
      }).catch((err) => { uv32RepTodas = null; uv32RepResultado = null; uv32RepArchivo = null; avisar(err.message); pintar(); });
      e.value = ''; return;
    }
    if (e.id === 'rellenar') { rellenar = e.checked; return; }
    const k = e.dataset.k;
    if (!k) return;
    const v = e.type === 'checkbox' ? e.checked : e.value, id = sel;
    const hacer = () => {
      if (sec === 'canales') CP.ponerCanal(cp, id, k, v);
      else if (sec === 'contactos') CP.ponerContacto(cp, id, k, v);
      else if (sec === 'vfo') CP.ponerCanal(cp, k[0] === 'A' ? CP.VFO_A : CP.VFO_B, k.slice(2), v);
      else if (sec === 'aprs') CP.ponerAprs(cp, id, k, v);
      else if (sec === 'general' && (k === 'p25UnitId' || k === 'p25Wacn')) (k === 'p25UnitId' ? P25.ponerP25UnitId : P25.ponerP25Wacn)(cp, v);
      else if (sec === 'general') CP.ponerGeneral(cp, k, v);
      else if (sec === 'ajustes' && k === 'dmFmBloqueada') AJ.ponerFmBloqueada(cp, v);
      else if (sec === 'ajustes') AJ.ponerAjuste(cp, k, v);
      else if (sec === 'atajos') { const x = AJ.atajos(cp).find((a) => a.n === id); AJ.ponerAtajo(cp, id, { tecla: k === 'tecla' ? Number(v) : x.tecla, sk1: k === 'sk1' ? v : x.sk1, sk2: k === 'sk2' ? v : x.sk2, mantener: k === 'mantener' ? v : x.mantener }); }
      else if (sec === 'mensajes') EX.ponerFrase(cp, Number(k), v);
      else if (sec === 'satelites') { const [i, c] = k.split(':'); EX.ponerSatelite(cp, Number(i), c, v); }
      else if (sec === 'temas') { if (k === 'nombreTema') EX.nombrarTema(cp, temaSel, v); else EX.ponerColor(cp, temaSel, Number(k), v); }
      else if (sec === 'zonas' && k === 'ocultarFrec') AJ.ponerZonaOcultarFrec(cp, id, Number(v));
      else if (sec === 'uv32') uv32Poner(k, v);
      else if (sec === 'uv32pant' || sec === 'uv32radio' || sec === 'uv32bt' || sec === 'uv32gps') uv32AjPoner(k, v);
      else if (sec === 'uv32dtmf') uv32DtmfPoner(k, v);
      else if (sec === 'uv32sat' || sec === 'uv32rep') uv32PosPoner(k, v);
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
    else if (ev.target.matches('tr[data-id]') && sec !== 'uv32' && (ev.key === 'Enter' || ev.key === 'Delete')) { sel = Number(ev.target.dataset.id); if (ev.key === 'Delete') quitar(); else pintar(); }
  });
  document.addEventListener('dragover', (ev) => ev.preventDefault());
  document.addEventListener('drop', (ev) => { ev.preventDefault(); if (ev.dataTransfer.files[0]) abrirArchivo(ev.dataTransfer.files[0]); });
  addEventListener('beforeunload', (ev) => { if (sucio) ev.preventDefault(); });
  pintar();
})();
