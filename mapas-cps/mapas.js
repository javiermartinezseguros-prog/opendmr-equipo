// Seccion "Mapas" del CPS (nuestra). Se une al CPS con armar.js. Baja calles (OpenStreetMap) y alturas (AWS Terrain
// Tiles, a partir de SRTM), arma las curvas de nivel, comprime todo y lo graba en la flash de datos del handy.
//
// Formato (little endian), zonas alineadas a 4 KB desde MAP_BASE:
//   0 "OMP1"  4 u32 largo  8 i32 sur e5  12 i32 oeste e5  16 u16 columnas  18 u16 filas  20 u16 celda e5  22 u16 0
//   24 char nombre[16]  40 u32 indice[columnas*filas+1] (desde el inicio de la zona)  luego las celdas
//   celda: registros  u8 tipo, u8 puntos, puntos x (u8 x, u8 y)  x hacia el este, y hacia el norte, 0..255 = la celda
//   tipos, en orden dentro de la celda: 0 ruta/avenida, 1 agua, 2 via, 3 curva maestra, 4 calle, 5 curva, 6 sendero
const __ui_pages_maps = (() => {
const { el, button, pageHead, progress, status, toast } = __ui_dom;
const { app, linkFree, online, beginTransfer, endTransfer, render } = __ui_state;

const MAP_BASE = 0x800000, MAP_END = 0xBF0000, SECTOR = 4096, CELL = 1000; // 0.01 grados
const R = 111320; // metros por grado de latitud
const sel = { lat: -34.6037, lon: -58.3816, km: 10, zoom: 12, name: '', step: 20,
  roads: true, water: true, rail: true, contours: true };
let zones = [], loaded = false, working = false, preview = null, previewRadius = 800;

/* ---- guardado en el navegador ---- */
const db = () => new Promise((ok, no) => {
  const q = indexedDB.open('opendmr-mapas', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('zonas', { keyPath: 'id' });
  q.onsuccess = () => ok(q.result);
  q.onerror = () => no(q.error);
});
const store = async (mode, fn) => {
  try {
    const d = await db();
    return await new Promise((ok, no) => {
      const tx = d.transaction('zonas', mode), q = fn(tx.objectStore('zonas'));
      tx.oncomplete = () => ok(q?.result);
      tx.onerror = () => no(tx.error);
    });
  } catch (e) { return undefined; } // sin almacenamiento: las zonas quedan solo mientras la pagina esta abierta
};

/* ---- geometria ---- */
const bbox = () => {
  const dLat = sel.km * 500 / R, dLon = sel.km * 500 / (R * Math.cos(sel.lat * Math.PI / 180));
  const step = CELL / 1e5;
  const s = Math.floor((sel.lat - dLat) / step) * step, w = Math.floor((sel.lon - dLon) / step) * step;
  const rows = Math.ceil((sel.lat + dLat - s) / step), cols = Math.ceil((sel.lon + dLon - w) / step);
  return { s, w, rows, cols, n: s + rows * step, e: w + cols * step, step };
};

// Douglas-Peucker, en metros
function simplify(pts, tol, k) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const ax = pts[a][0] * k, ay = pts[a][1] * R, dx = pts[b][0] * k - ax, dy = pts[b][1] * R - ay;
    const len = Math.hypot(dx, dy);
    let far = -1, fd = tol;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] * k - ax, py = pts[i][1] * R - ay;
      const d = len ? Math.abs(px * dy - py * dx) / len : Math.hypot(px, py);
      if (d > fd) { fd = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((p, i) => keep[i]);
}

// reparte una linea ([lon, lat]) en las celdas que cruza
function toCells(box, cells, type, pts) {
  const u = pts.map(([lon, lat]) => [(lon - box.w) / box.step, (lat - box.s) / box.step]);
  let run = null, runCell = -1;
  const flush = () => {
    if (run && run.length > 1) {
      for (let i = 0; i < run.length - 1; i += 254) cells[runCell].push([type, run.slice(i, i + 255)]);
    }
    run = null; runCell = -1;
  };
  for (let i = 1; i < u.length; i++) {
    const [x0, y0] = u[i - 1], [x1, y1] = u[i];
    const cuts = [0, 1];
    for (const [a, b] of [[x0, x1], [y0, y1]]) {
      for (let g = Math.floor(Math.min(a, b)) + 1; g < Math.max(a, b); g++) cuts.push((g - a) / (b - a));
    }
    cuts.sort((p, q) => p - q);
    for (let c = 1; c < cuts.length; c++) {
      const ta = cuts[c - 1], tb = cuts[c];
      const ax = x0 + (x1 - x0) * ta, ay = y0 + (y1 - y0) * ta, bx = x0 + (x1 - x0) * tb, by = y0 + (y1 - y0) * tb;
      const cx = Math.floor((ax + bx) / 2), cy = Math.floor((ay + by) / 2);
      if (cx < 0 || cy < 0 || cx >= box.cols || cy >= box.rows) { flush(); continue; }
      const cell = cy * box.cols + cx;
      const q = (v, o) => Math.max(0, Math.min(255, Math.round((v - o) * 255)));
      const a = [q(ax, cx), q(ay, cy)], b = [q(bx, cx), q(by, cy)];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      if (cell !== runCell || run[run.length - 1][0] !== a[0] || run[run.length - 1][1] !== a[1]) {
        flush(); run = [a]; runCell = cell;
      }
      run.push(b);
    }
  }
  flush();
}

/* ---- calles y agua ---- */
const BIG = /^(motorway|trunk|primary|secondary)(_link)?$/, PATH = /^(path|footway|track|bridleway|cycleway|steps|pedestrian)$/;

async function fetchOsm(box) {
  const a = `(${box.s.toFixed(5)},${box.w.toFixed(5)},${box.n.toFixed(5)},${box.e.toFixed(5)})`;
  let parts = '';
  if (sel.roads) parts += `way[highway]${a};`;
  if (sel.rail) parts += `way[railway=rail]${a};`;
  if (sel.water) parts += `way[waterway~"^(river|stream|canal)$"]${a};way[natural~"^(water|coastline)$"]${a};relation[natural=water]${a};`;
  if (!parts) return [];
  const query = `[out:json][timeout:180][maxsize:268435456];(${parts});out geom${a};`;
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: query }) });
  if (!r.ok) throw new Error(`OpenStreetMap respondió ${r.status}; probá de nuevo en un minuto o con una zona más chica`);
  return (await r.json()).elements;
}

function osmLines(elements) {
  const out = [];
  const add = (type, geometry) => {
    let line = [];
    for (const p of geometry ?? []) {
      if (p) line.push([p.lon, p.lat]);
      else { if (line.length > 1) out.push([type, line]); line = []; }
    }
    if (line.length > 1) out.push([type, line]);
  };
  for (const e of elements) {
    const t = e.tags ?? {};
    if (e.type === 'relation') { for (const m of e.members ?? []) if (m.role !== 'inner' || m.geometry) add(1, m.geometry); }
    else if (t.highway) add(BIG.test(t.highway) ? 0 : PATH.test(t.highway) ? 6 : 4, e.geometry);
    else if (t.railway) add(2, e.geometry);
    else add(1, e.geometry);
  }
  return out;
}

/* ---- alturas y curvas de nivel ---- */
const tileX = (lon, z) => (lon + 180) / 360 * 2 ** z;
const tileY = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };

async function heightGrid(box, say) {
  const z = sel.km > 20 ? 12 : 13;
  const x0 = Math.floor(tileX(box.w, z)), x1 = Math.floor(tileX(box.e, z));
  const y0 = Math.floor(tileY(box.n, z)), y1 = Math.floor(tileY(box.s, z));
  const tiles = new Map();
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d', { willReadFrequently: true });
  let done = 0;
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`);
    if (!r.ok) throw new Error(`No se pudo bajar la altura (${r.status})`);
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    g.drawImage(bmp, 0, 0);
    tiles.set(`${x}/${y}`, g.getImageData(0, 0, 256, 256).data);
    say(`Alturas ${++done} de ${(x1 - x0 + 1) * (y1 - y0 + 1)}`);
  }
  const at = (lon, lat) => {
    const px = tileX(lon, z) * 256, py = tileY(lat, z) * 256;
    const d = tiles.get(`${Math.floor(px / 256)}/${Math.floor(py / 256)}`);
    if (!d) return 0;
    const i = ((Math.floor(py) & 255) * 256 + (Math.floor(px) & 255)) * 4;
    return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
  };
  // paso de unos 30 m
  const k = R * Math.cos(sel.lat * Math.PI / 180);
  const nx = Math.ceil((box.e - box.w) * k / 30) + 1, ny = Math.ceil((box.n - box.s) * R / 30) + 1;
  const v = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    v[j * nx + i] = at(box.w + (box.e - box.w) * i / (nx - 1), box.s + (box.n - box.s) * j / (ny - 1));
  }
  // suavizado 3 x 3: sin esto las curvas salen con escalones
  const s = new Float32Array(v.length);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let sum = 0, n = 0;
    for (let b = Math.max(0, j - 1); b <= Math.min(ny - 1, j + 1); b++)
      for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) { sum += v[b * nx + a]; n++; }
    s[j * nx + i] = sum / n;
  }
  return { v: s, nx, ny };
}

// cuadrados marchantes: los tramos de cada nivel, unidos en lineas
function contourLines(box, grid, step) {
  const { v, nx, ny } = grid;
  let min = Infinity, max = -Infinity;
  for (const h of v) { if (h < min) min = h; if (h > max) max = h; }
  const out = [];
  const lonAt = (i) => box.w + (box.e - box.w) * i / (nx - 1), latAt = (j) => box.s + (box.n - box.s) * j / (ny - 1);
  for (let level = Math.ceil(min / step) * step; level <= max; level += step) {
    if (level === 0) continue; // la costa ya la dibuja el agua
    const ends = new Map(), segs = [];
    const point = new Map();
    const edge = (i, j, vertical) => {
      const key = `${i},${j},${vertical ? 1 : 0}`;
      if (!point.has(key)) {
        const a = v[j * nx + i], b = vertical ? v[(j + 1) * nx + i] : v[j * nx + i + 1];
        const t = (level - a) / (b - a);
        point.set(key, vertical ? [lonAt(i), latAt(j + t)] : [lonAt(i + t), latAt(j)]);
      }
      return key;
    };
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const c = (v[j * nx + i] > level ? 1 : 0) | (v[j * nx + i + 1] > level ? 2 : 0) |
        (v[(j + 1) * nx + i + 1] > level ? 4 : 0) | (v[(j + 1) * nx + i] > level ? 8 : 0);
      if (c === 0 || c === 15) continue;
      const bottom = () => edge(i, j, false), top = () => edge(i, j + 1, false);
      const left = () => edge(i, j, true), right = () => edge(i + 1, j, true);
      const pairs = { 1: [[left, bottom]], 2: [[bottom, right]], 3: [[left, right]], 4: [[right, top]],
        5: [[left, top], [bottom, right]], 6: [[bottom, top]], 7: [[left, top]], 8: [[top, left]], 9: [[top, bottom]],
        10: [[left, bottom], [right, top]], 11: [[top, right]], 12: [[right, left]], 13: [[right, bottom]], 14: [[bottom, left]] }[c];
      for (const [a, b] of pairs) {
        const s = [a(), b()], id = segs.length;
        segs.push(s);
        for (const k of s) { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(id); }
      }
    }
    const used = new Uint8Array(segs.length);
    const next = (k) => (ends.get(k) ?? []).find((id) => !used[id]);
    for (let first = 0; first < segs.length; first++) {
      if (used[first]) continue;
      used[first] = 1;
      const line = [...segs[first]];
      for (const front of [false, true]) {
        for (let id; (id = next(front ? line[0] : line[line.length - 1])) !== undefined;) {
          used[id] = 1;
          const k = front ? line[0] : line[line.length - 1];
          const other = segs[id][0] === k ? segs[id][1] : segs[id][0];
          if (front) line.unshift(other); else line.push(other);
        }
      }
      if (line.length > 3) out.push([Math.round(level / step) % 5 === 0 ? 3 : 5, line.map((k) => point.get(k))]);
    }
  }
  return out;
}

/* ---- la zona comprimida ---- */
function encode(box, lines, name) {
  const cells = Array.from({ length: box.rows * box.cols }, () => []);
  const k = R * Math.cos(sel.lat * Math.PI / 180);
  for (const [type, pts] of lines) toCells(box, cells, type, simplify(pts, type === 3 || type === 5 ? 9 : 4, k));
  const head = 40 + 4 * (cells.length + 1);
  let size = head;
  for (const c of cells) for (const [, p] of c) size += 2 + 2 * p.length;
  const out = new Uint8Array(size), v = new DataView(out.buffer);
  out.set([0x4F, 0x4D, 0x50, 0x31], 0);
  v.setUint32(4, size, true);
  v.setInt32(8, Math.round(box.s * 1e5), true);
  v.setInt32(12, Math.round(box.w * 1e5), true);
  v.setUint16(16, box.cols, true);
  v.setUint16(18, box.rows, true);
  v.setUint16(20, CELL, true);
  out.set(new TextEncoder().encode(name).subarray(0, 15), 24);
  let at = head;
  cells.forEach((c, i) => {
    v.setUint32(40 + 4 * i, at, true);
    c.sort((a, b) => a[0] - b[0]);
    for (const [type, p] of c) {
      out[at++] = type; out[at++] = p.length;
      for (const [x, y] of p) { out[at++] = x; out[at++] = y; }
    }
  });
  v.setUint32(40 + 4 * cells.length, at, true);
  return out;
}

const aligned = (n) => Math.ceil(n / SECTOR) * SECTOR;
const used = () => zones.reduce((s, z) => s + aligned(z.data.length), 0);

async function addZone(say) {
  const box = bbox();
  say('Bajando calles y agua…');
  let lines = osmLines(await fetchOsm(box));
  if (sel.contours) {
    const grid = await heightGrid(box, say);
    say('Calculando curvas de nivel…');
    await new Promise((r) => setTimeout(r));
    lines = lines.concat(contourLines(box, grid, sel.step));
  }
  if (!lines.length) throw new Error('No hay nada para dibujar en esa zona');
  say('Comprimiendo…');
  const data = encode(box, lines, sel.name.trim() || `Zona ${zones.length + 1}`);
  const zone = { id: Date.now(), name: sel.name.trim() || `Zona ${zones.length + 1}`, km: sel.km, lat: sel.lat, lon: sel.lon, data };
  zones.push(zone);
  await store('readwrite', (s) => s.put(zone));
  preview = zone;
  return zone;
}

/* ---- grabado ---- */
async function upload() {
  if (!online()) { toast('Primero conectá el handy'); return; }
  if (used() > MAP_END - MAP_BASE) { toast('No entra: sacá alguna zona'); return; }
  if (!linkFree() || !beginTransfer()) return;
  working = true;
  try {
    const total = used() + (used() < MAP_END - MAP_BASE ? SECTOR : 0);
    const all = new Uint8Array(total).fill(0xFF); // el ultimo sector en 0xFF marca el final
    let at = 0;
    for (const z of zones) { all.set(z.data, at); at += aligned(z.data.length); }
    await app.link.speedUp(0);
    for (let o = 0; o < total; o += SECTOR) {
      await app.link.writeVerifiedSector((MAP_BASE + o) / SECTOR, all.subarray(o, o + SECTOR), () => {}, true);
      progress(o / SECTOR + 1, total / SECTOR);
      status(`Grabando mapas ${Math.floor(100 * (o + SECTOR) / total)}%`);
    }
    status('Mapas grabados en el handy');
    toast('Mapas grabados', 5000);
  } catch (e) {
    toast(`No se pudo grabar: ${e.message}. ¿El handy tiene el firmware con mapas?`, 9000);
  } finally {
    try { if (online()) { await app.link.speedDown(); await app.link.closeScreen(); } } catch (e) { /* el cable se cayo */ }
    progress(0, 0);
    working = false;
    endTransfer();
  }
}

/* ---- dibujo como en el handy ---- */
const COLOURS = ['#ffffff', '#3b9dff', '#c98cff', '#c08a4a', '#8d8d96', '#6e5536', '#5a6e5a'];

function drawPreview(cv, zone) {
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 240, 200);
  if (!zone) return;
  const d = zone.data, v = new DataView(d.buffer, d.byteOffset);
  const s = v.getInt32(8, true), w = v.getInt32(12, true), cols = v.getUint16(16, true), rows = v.getUint16(18, true);
  const cy = zone.lat * 1e5, cx = zone.lon * 1e5;
  const ppm = 100 / previewRadius, kx = 1.1132 * Math.cos(zone.lat * Math.PI / 180), ky = 1.1132;
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const i = row * cols + col;
    let at = v.getUint32(40 + 4 * i, true);
    const end = v.getUint32(44 + 4 * i, true);
    const left = 120 + (w + col * CELL - cx) * kx * ppm, bottom = 100 - (s + row * CELL - cy) * ky * ppm;
    if (left > 240 || bottom < 0 || left + CELL * kx * ppm < 0 || bottom - CELL * ky * ppm > 200) continue;
    while (at < end) {
      const type = d[at], n = d[at + 1];
      if (previewRadius > 2000 && type > 3) break;
      g.strokeStyle = COLOURS[type]; g.lineWidth = type === 0 || type === 3 ? 1.6 : 1;
      g.beginPath();
      for (let p = 0; p < n; p++) {
        const x = left + d[at + 2 + 2 * p] / 255 * CELL * kx * ppm, y = bottom - d[at + 3 + 2 * p] / 255 * CELL * ky * ppm;
        if (p) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
      at += 2 + 2 * n;
    }
  }
  g.fillStyle = '#ffb020'; g.beginPath(); g.arc(120, 100, 4, 0, 7); g.fill();
}

/* ---- el mapa para elegir ---- */
function chooser(redrawInfo) {
  const cv = el('canvas', { width: 440, height: 440 });
  cv.style.cssText = 'width:440px;max-width:100%;border-radius:10px;cursor:grab;background:#888;touch-action:none';
  const cache = chooser.cache ??= new Map();
  const world = () => 256 * 2 ** sel.zoom;
  const draw = () => {
    const g = cv.getContext('2d');
    g.fillStyle = '#888'; g.fillRect(0, 0, 440, 440);
    const cx = tileX(sel.lon, sel.zoom) * 256, cy = tileY(sel.lat, sel.zoom) * 256;
    for (let x = Math.floor((cx - 220) / 256); x <= Math.floor((cx + 220) / 256); x++) {
      for (let y = Math.floor((cy - 220) / 256); y <= Math.floor((cy + 220) / 256); y++) {
        const key = `${sel.zoom}/${x}/${y}`;
        let img = cache.get(key);
        if (!img) {
          img = new Image();
          img.onload = () => draw();
          img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${sel.zoom}/${y}/${x}`;
          cache.set(key, img);
        }
        if (img.complete && img.naturalWidth) g.drawImage(img, x * 256 - cx + 220, y * 256 - cy + 220);
      }
    }
    const b = bbox();
    const px = (lon) => tileX(lon, sel.zoom) * 256 - cx + 220, py = (lat) => tileY(lat, sel.zoom) * 256 - cy + 220;
    g.strokeStyle = '#e8590c'; g.lineWidth = 3; g.fillStyle = 'rgba(232,89,12,.12)';
    g.fillRect(px(b.w), py(b.n), px(b.e) - px(b.w), py(b.s) - py(b.n));
    g.strokeRect(px(b.w), py(b.n), px(b.e) - px(b.w), py(b.s) - py(b.n));
    g.fillStyle = '#000'; g.font = '11px sans-serif'; g.fillText('Mapa: © Esri y colaboradores', 6, 434);
  };
  let drag = null;
  cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointerup', () => { drag = null; redrawInfo(); });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const scale = 440 / cv.clientWidth;
    const x = tileX(sel.lon, sel.zoom) * 256 - (e.clientX - drag[0]) * scale;
    const y = tileY(sel.lat, sel.zoom) * 256 - (e.clientY - drag[1]) * scale;
    drag = [e.clientX, e.clientY];
    sel.lon = x / world() * 360 - 180;
    sel.lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / world()))) * 180 / Math.PI;
    draw();
  });
  const zoom = (d) => { sel.zoom = Math.max(3, Math.min(17, sel.zoom + d)); draw(); };
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  draw();
  return { cv, draw, zoom };
}

async function search(text, map) {
  if (!text.trim()) return;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(text)}`);
    const [hit] = await r.json();
    if (!hit) { toast('No encontré ese lugar'); return; }
    sel.lat = +hit.lat; sel.lon = +hit.lon; sel.zoom = 12;
    map.draw();
  } catch (e) { toast('No se pudo buscar (¿hay internet en la máquina virtual?)'); }
}

function view(main) {
  if (!loaded) {
    loaded = true;
    store('readonly', (s) => s.getAll()).then((all) => { if (all?.length) { zones = all; preview = all[0]; render(); } });
  }
  const map = chooser(() => {});
  const note = el('p', { class: 'muted' }, working ? 'Trabajando…' : '');
  const option = (key, label) => el('label', {}, el('input', { type: 'checkbox', checked: sel[key], onchange: (e) => { sel[key] = e.target.checked; } }), ` ${label} `);
  const select = (key, values, label, after) => el('label', {}, `${label} `, el('select', { onchange: (e) => { sel[key] = +e.target.value; after?.(); } },
    values.map(([v, text]) => el('option', { value: v, selected: sel[key] === v }, text))));
  const find = el('input', { type: 'text', placeholder: 'Buscar una ciudad o lugar', onkeydown: (e) => { if (e.key === 'Enter') search(e.target.value, map); } });
  const add = button('Preparar esta zona', 'download', async () => {
    if (working) return;
    working = true; add.disabled = true;
    try {
      const z = await addZone((t) => { note.textContent = t; });
      toast(`«${z.name}» lista: ${Math.ceil(z.data.length / 1024)} KB`, 5000);
    } catch (e) {
      toast(e.message, 9000);
    } finally {
      working = false;
      render();
    }
  }, 'primary');
  const screen = el('canvas', { width: 240, height: 200 });
  screen.style.cssText = 'width:360px;max-width:100%;border-radius:10px;background:#000';
  drawPreview(screen, preview);
  const radius = el('select', { onchange: (e) => { previewRadius = +e.target.value; drawPreview(screen, preview); } },
    [200, 500, 800, 1000, 2000, 5000].map((m) => el('option', { value: m, selected: previewRadius === m }, m < 1000 ? `${m} m` : `${m / 1000} km`)));
  const kb = Math.ceil(used() / 1024), max = (MAP_END - MAP_BASE) / 1024;
  const list = zones.map((z) => el('p', {},
    el('button', { onclick: () => { preview = z; sel.lat = z.lat; sel.lon = z.lon; render(); } }, 'Ver'), ' ',
    el('button', { onclick: async () => { zones = zones.filter((q) => q !== z); if (preview === z) preview = zones[0] ?? null; await store('readwrite', (s) => s.delete(z.id)); render(); } }, 'Quitar'),
    `  ${z.name} · ${z.km} km · ${Math.ceil(z.data.length / 1024)} KB`));
  const wrap = el('div', { class: 'general-cards' },
    el('div', { class: 'card form-card' },
      el('h3', { class: 'card-title' }, '1. Elegí la zona'),
      el('p', {}, find, ' ', el('button', { onclick: () => search(find.value, map) }, 'Buscar'), ' ',
        el('button', { onclick: () => map.zoom(1) }, '+'), ' ', el('button', { onclick: () => map.zoom(-1) }, '−')),
      map.cv,
      el('p', {}, select('km', [[3, '3 km'], [5, '5 km'], [10, '10 km'], [20, '20 km'], [30, '30 km']], 'Lado del cuadrado', () => map.draw()), '  ',
        el('input', { type: 'text', maxLength: 15, placeholder: 'Nombre', value: sel.name, oninput: (e) => { sel.name = e.target.value; } })),
      el('p', {}, option('roads', 'Calles'), option('water', 'Agua'), option('rail', 'Vías'), option('contours', 'Curvas de nivel'),
        select('step', [[10, 'cada 10 m'], [20, 'cada 20 m'], [50, 'cada 50 m'], [100, 'cada 100 m']], '')),
      el('p', {}, add), note),
    el('div', { class: 'card form-card' },
      el('h3', { class: 'card-title' }, '2. Zonas preparadas'),
      list.length ? list : el('p', { class: 'muted' }, 'Todavía no hay ninguna.'),
      el('p', {}, `Ocupado: ${kb} de ${max} KB (${Math.round(100 * kb / max)}%)`),
      el('p', {}, button('Cargar en el handy', 'upload', upload, 'primary')),
      el('p', { class: 'muted' }, online() ? 'Se graban todas las zonas de la lista (reemplazan a las anteriores).' : 'Conectá el handy para poder cargarlas.'),
      el('h3', { class: 'card-title' }, 'Cómo se va a ver'),
      screen,
      el('p', {}, 'Radio de la vista ', radius)));
  wrap.style.overflow = 'auto';
  main.append(pageHead('Mapas'), wrap);
}

return { view, _test: { sel, encode, addZone, upload, bbox, zones: () => zones, drawPreview, setRadius: (m) => { previewRadius = m; } } };
})();
if (typeof window !== 'undefined') window.__mapas = __ui_pages_maps;
