const test = require('node:test');
const assert = require('node:assert/strict');
const UV32 = require('../uv32.js');

// ---- radio simulada: memoria en sectores de 4 KB, como el chip de flash real detrás del "enlace con el sitio" ----
function crc16xmodem(bytes) {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc;
}
function canalFalso(opciones = {}) {
  const SECTOR = 4096;
  const memoria = new Map();  // dirección del sector -> Uint8Array(4096)
  const sector = (dir) => {
    const base = dir - (dir % SECTOR);
    if (!memoria.has(base)) memoria.set(base, new Uint8Array(SECTOR).fill(0xFF));
    return memoria.get(base);
  };
  const leerMem = (dir, n) => {
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const d = dir + i; out[i] = sector(d)[d % SECTOR]; }
    return out;
  };
  let cola = new Uint8Array(0), ffSeguidas = 0;
  const encolar = (bytes) => { const j = new Uint8Array(cola.length + bytes.length); j.set(cola); j.set(Uint8Array.from(bytes), cola.length); cola = j; };
  return {
    pedidos: [],
    async escribir(bytes) {
      bytes = Uint8Array.from(bytes);
      if (bytes.every((b) => b === 0xFF)) return;  // el tramo de FF que abre el enlace solo: no es una trama
      assert.equal(bytes[0], 0x5A); assert.equal(bytes[1], 0xA5);
      const cmd = String.fromCharCode(bytes[2]);
      const dir = (bytes[3] << 16) | (bytes[4] << 8) | bytes[5];
      const largo = (bytes[6] << 8) | bytes[7];
      const datos = bytes.slice(8, 8 + largo);
      const crcRecibido = (bytes[bytes.length - 2] << 8) | bytes[bytes.length - 1];
      const cuerpo = bytes.slice(2, bytes.length - 2);
      this.pedidos.push({ cmd, dir, largo });
      if (crc16xmodem(cuerpo) !== crcRecibido) { encolar([0x15, 0x43]); return; }  // 'C': CRC no coincide
      if (cmd === 'H') { encolar([0x06, 0x01, 0x02, 0x03, 0x00]); return; }
      if (cmd === 'V') { encolar([0x06, (opciones.mayor ?? 9), (opciones.menor ?? 4), 1, 0xE8, 0x03, 0, 0]); return; }  // canales=1000 (b[3..4] bajo,alto), b[5] y b[6] de repuesto (el firmware manda 2, no 1)
      if (cmd === 'R') {  // los "datos" del pedido de R no son datos: son el largo (2 bytes) a devolver
        const nPedidos = (datos[0] << 8) | datos[1];
        const d = leerMem(dir, nPedidos);
        encolar([0x06, ...d, (crc16xmodem(d) >> 8) & 255, crc16xmodem(d) & 255]);
        return;
      }
      if (cmd === 'E') {
        if (opciones.fallaAlBorrar && opciones.fallaAlBorrar === dir) { encolar([0x15, 0x54]); return; }
        memoria.set(dir - (dir % SECTOR), new Uint8Array(SECTOR).fill(0xFF));
        encolar([0x06]); return;
      }
      if (cmd === 'W') {
        // el firmware real no deja que un W cruce una página de 256 bytes (línea ~7808 de main.c)
        if (!largo || ((dir & 0xFF) + largo) > 256) { encolar([0x15, 0x41]); return; }  // 'A': esa dirección no se puede tocar
        for (let i = 0; i < datos.length; i++) { const d = dir + i; sector(d)[d % SECTOR] = datos[i]; }
        encolar([0x06]); return;
      }
      if (cmd === 'Q') { encolar([0x06]); return; }
      throw new Error('canalFalso: comando no esperado ' + cmd);
    },
    async leer(n) {
      if (cola.length < n) throw new Error('canalFalso: faltan bytes (quiere ' + n + ', hay ' + cola.length + ')');
      const r = cola.slice(0, n); cola = cola.slice(n); return r;
    },
    async cerrar() {},
  };
}

test('hola(): lee el ID de chip y el estado', async () => {
  const c = canalFalso();
  const r = await UV32.hola(c);
  assert.equal(r.chip, '01 02 03');
  assert.equal(r.estado, 0);
});

test('version(): mayor, menor y cantidad de canales que admite el enlace', async () => {
  const c = canalFalso({ mayor: 9, menor: 4 });
  const r = await UV32.version(c);
  assert.deepEqual(r, { mayor: 9, menor: 4, puede: 1, canales: 1000, austral: null });
  assert.equal(UV32.nombreFirmware(r), 'WaveX 9.4');
});

test('nombreFirmware(): Austral manda el ave y la versión en los dos bytes de repuesto', () => {
  assert.equal(UV32.nombreFirmware({ mayor: 9, menor: 4, austral: { ave: 'Hornero', version: '1.1' } }), 'Austral Hornero 1.1');
});

test('leerCanales(): una radio sin lista propia (memoria en 0xFF) da una lista vacía', async () => {
  const c = canalFalso();
  assert.deepEqual(await UV32.leerCanales(c), []);
});

test('hola() + version() + leerCanales(), una detrás de otra en la misma conexión (como hace la app), no se desalinean', async () => {
  // Bug real (28/12/2026): version() leía un byte de menos de la respuesta al comando V (el firmware manda
  // 2 bytes de repuesto, no 1); ese byte sin leer se corría a la cuenta del próximo comando. "Conectar por
  // el cable" (hola+version solos) no lo mostraba; "Leer canales del handy" (hola+version+leerCanales, todo
  // en la misma conexión) sí, con "Error al leer: 6".
  const c = canalFalso();
  await UV32.hola(c);
  await UV32.version(c);
  assert.deepEqual(await UV32.leerCanales(c), []);
});

test('escribirCanales() + leerCanales(): ida y vuelta igual, con varios canales y sectores', async () => {
  const c = canalFalso();
  const canales = [
    { f: 146520000, shift: 0, num: 1, dcs: 0, tone: 0, flags: 0, nombre: 'SIMPLEX', zona: 1, mp: 0 },
    { f: 146940000, shift: -600000, num: 2, dcs: 0, tone: 13, flags: 0, nombre: 'REPETIDORA', zona: 1, mp: (1 << 2) | 2 },
    { f: 446000000, shift: 0, num: 3, dcs: 23, tone: 0, flags: UV32.CH_DCS, nombre: 'DCS', zona: 2, mp: 0 },
    { f: 155000000, shift: 0, num: 4, dcs: 0, tone: 0, flags: UV32.CH_SKIP | UV32.CH_NOTX, nombre: 'SOLO ESCUCHA', zona: 0, mp: 0 },
  ];
  await UV32.escribirCanales(c, canales);
  const releido = await UV32.leerCanales(c);
  assert.equal(releido.length, canales.length);
  for (let i = 0; i < canales.length; i++) assert.deepEqual(releido[i], canales[i]);
});

test('escribirCanales(): una lista grande (varios sectores de 4 KB) se escribe y relee entera', async () => {
  const c = canalFalso();
  const canales = Array.from({ length: 250 }, (_, i) => ({
    f: 146000000 + i * 25000, shift: 0, num: i, dcs: 0, tone: 0, flags: 0, nombre: 'CH' + i, zona: 0, mp: 0,
  }));
  await UV32.escribirCanales(c, canales);
  const releido = await UV32.leerCanales(c);
  assert.equal(releido.length, 250);
  assert.deepEqual(releido[0], canales[0]);
  assert.deepEqual(releido[249], canales[249]);
});

test('escribirCanales(): más de 1000 canales se rechaza antes de tocar el cable', async () => {
  const c = canalFalso();
  const demasiados = Array.from({ length: 1001 }, () => ({ f: 146000000, shift: 0, num: 0, dcs: 0, tone: 0, flags: 0, nombre: '', zona: 0, mp: 0 }));
  await assert.rejects(() => UV32.escribirCanales(c, demasiados), /1000/);
  assert.equal(c.pedidos.length, 0);  // no se mandó ninguna trama
});

test('un borrado que falla en la radio se informa con el motivo', async () => {
  const c = canalFalso({ fallaAlBorrar: 0x1F0000 });
  await assert.rejects(
    () => UV32.escribirCanales(c, [{ f: 146000000, shift: 0, num: 0, dcs: 0, tone: 0, flags: 0, nombre: 'X', zona: 0, mp: 0 }]),
    /no terminó a tiempo/,
  );
});

test('nombre de hasta 12 letras no se corta ni arrastra basura', async () => {
  const c = canalFalso();
  await UV32.escribirCanales(c, [{ f: 146000000, shift: 0, num: 0, dcs: 0, tone: 0, flags: 0, nombre: 'DOCE LETRAS', zona: 0, mp: 0 }]);
  const [r] = await UV32.leerCanales(c);
  assert.equal(r.nombre, 'DOCE LETRAS');
});

test('leerZonas(): una radio sin zonas propias da una lista vacía', async () => {
  const c = canalFalso();
  assert.deepEqual(await UV32.leerZonas(c), []);
});

test('escribirZonas() + leerZonas(): ida y vuelta, nombres cortos y completos', async () => {
  const c = canalFalso();
  await UV32.escribirZonas(c, ['CEPA', 'LUJAN']);
  const releido = await UV32.leerZonas(c);
  assert.equal(releido.length, 15);
  assert.equal(releido[0], 'CEPA');
  assert.equal(releido[1], 'LUJAN');
  for (let i = 2; i < 15; i++) assert.equal(releido[i], '');
});

test('escribirZonas(): más de 15 zonas se rechaza antes de tocar el cable', async () => {
  const c = canalFalso();
  await assert.rejects(() => UV32.escribirZonas(c, Array.from({ length: 16 }, (_, i) => 'Z' + i)), /15/);
  assert.equal(c.pedidos.length, 0);
});

test('leerAjustes(): una radio que nunca escribió Ajustes da todo "de fábrica" (0xFFFF)', async () => {
  const c = canalFalso();
  const w = await UV32.leerAjustes(c);
  assert.equal(w.length, 512);
  assert.ok([...w].every((v) => v === 0xFFFF));
  const campos = UV32.ajCampos(w);
  assert.equal(campos.brillo, null);
  assert.equal(campos.lat, null);
  assert.equal(campos.chip4819, false);
  assert.equal(campos.mdcId, 0x1234);
});

test('escribirPalabraAjuste() + leerAjustes(): un cambio de a una palabra, sin tocar las demás', async () => {
  const c = canalFalso();
  await UV32.escribirPalabraAjuste(c, 511, 0x4F46);  // "propia": pone el imán primero, como haría el CPS real
  await UV32.escribirPalabraAjuste(c, UV32.AJ_BRI, 75);
  await UV32.escribirPalabraAjuste(c, UV32.AJ_CHIP, 1);
  const w = await UV32.leerAjustes(c);
  const campos = UV32.ajCampos(w);
  assert.equal(campos.brillo, 75);
  assert.equal(campos.chip4819, true);
  assert.equal(campos.lat, null);  // lo que no se tocó sigue "de fábrica"
  assert.equal(campos.mdcId, 0x1234);
});

test('ajCampos(): mi ubicación fija se decodifica en grados, como la guarda la radio', async () => {
  const c = canalFalso();
  await UV32.escribirPalabraAjuste(c, 511, 0x4F46);
  const lat = -34.6, lon = -58.4;
  const la = Math.round(lat * 600000) + 54000000, lo = Math.round(lon * 600000) + 108000000;
  await UV32.escribirPalabraAjuste(c, UV32.AJ_LAT_HI, (la >>> 16) & 0xFFFF);
  await UV32.escribirPalabraAjuste(c, UV32.AJ_LAT_LO, la & 0xFFFF);
  await UV32.escribirPalabraAjuste(c, UV32.AJ_LON_HI, (lo >>> 16) & 0xFFFF);
  await UV32.escribirPalabraAjuste(c, UV32.AJ_LON_LO, lo & 0xFFFF);
  const campos = UV32.ajCampos(await UV32.leerAjustes(c));
  assert.ok(Math.abs(campos.lat - lat) < 0.00001);
  assert.ok(Math.abs(campos.lon - lon) < 0.00001);
});

test('ajCampos(): FM apagada y frecuencia propia de APRS', async () => {
  const c = canalFalso();
  await UV32.escribirPalabraAjuste(c, 511, 0x4F46);
  await UV32.escribirPalabraAjuste(c, UV32.AJ_FM, 2);
  const freq = Math.round(154.6 * 100000);
  await UV32.escribirPalabraAjuste(c, UV32.AJ_APF_HI, (freq >>> 16) & 0xFFFF);
  await UV32.escribirPalabraAjuste(c, UV32.AJ_APF_LO, freq & 0xFFFF);
  const campos = UV32.ajCampos(await UV32.leerAjustes(c));
  assert.equal(campos.fmApagada, true);
  assert.ok(Math.abs(campos.aprsFrecuenciaPropia - 154.6) < 0.00001);
});

test('leerContactosDtmf(): una radio sin contactos propios da una lista vacía', async () => {
  const c = canalFalso();
  assert.deepEqual(await UV32.leerContactosDtmf(c), []);
});

test('escribirContactosDtmf() + leerContactosDtmf(): ida y vuelta, con el ID y el nombre', async () => {
  const c = canalFalso();
  await UV32.escribirContactosDtmf(c, [{ id: 12, nombre: 'Marcos' }, { id: 34, nombre: 'Romina' }]);
  const releido = await UV32.leerContactosDtmf(c);
  assert.deepEqual(releido, [{ id: 12, nombre: 'Marcos' }, { id: 34, nombre: 'Romina' }]);
});

test('escribirContactosDtmf(): más de 32 contactos se rechaza antes de tocar el cable', async () => {
  const c = canalFalso();
  await assert.rejects(
    () => UV32.escribirContactosDtmf(c, Array.from({ length: 33 }, (_, i) => ({ id: i, nombre: 'C' + i }))),
    /32/,
  );
  assert.equal(c.pedidos.length, 0);
});

test('leerRepetidoras(): una radio sin lista propia da una lista vacía', async () => {
  const c = canalFalso();
  assert.deepEqual(await UV32.leerRepetidoras(c), []);
});

test('escribirRepetidoras() + leerRepetidoras(): ida y vuelta igual, ya ordenada por frecuencia', async () => {
  const c = canalFalso();
  const repetidoras = [
    { f: 446000000, shift: -600000, lat: -204500000, lon: -581234000, tone: 13, flags: 0, nombre: 'LU1ABC' },
    { f: 146520000, shift: 0, lat: -204000000, lon: -581000000, tone: 0, flags: 0, nombre: 'LU2XYZ' },
  ];
  await UV32.escribirRepetidoras(c, repetidoras);
  const releido = await UV32.leerRepetidoras(c);
  // se graba ordenada por frecuencia (la radio la busca con binaria): el segundo registro queda primero
  assert.deepEqual(releido, [repetidoras[1], repetidoras[0]]);
});

test('escribirRepetidoras(): más de 4000 repetidoras se rechaza antes de tocar el cable', async () => {
  const c = canalFalso();
  await assert.rejects(
    () => UV32.escribirRepetidoras(c, Array.from({ length: 4001 }, (_, i) => ({ f: i, shift: 0, lat: 0, lon: 0, tone: 0, flags: 0, nombre: '' }))),
    /4000/,
  );
  assert.equal(c.pedidos.length, 0);
});

test('leerSatelites(): una radio sin datos propios da listas vacías', async () => {
  const c = canalFalso();
  assert.deepEqual(await UV32.leerSatelites(c), { hecho: 0, satelites: [], pasadas: [] });
});

test('escribirSatelites() + leerSatelites(): ida y vuelta igual, satélites y pasadas', async () => {
  const c = canalFalso();
  const satelites = [{ nombre: 'ISS', bajada: 43780000, subida: 14599000, tono: 5 }, { nombre: 'AO-91', bajada: 14596000, subida: 43525000, tono: 0 }];
  const pasadas = [{
    t: 1798000000, dur: 600, sat: 0, maxel: 54,
    az: [10, 20, 40, 60, 90, 120, 140, 160, 170], el: [0, 10, 25, 40, 54, 40, 25, 10, 0],
    rr: [120, 90, 40, 10, 0, -10, -40, -90, -120],
  }];
  await UV32.escribirSatelites(c, satelites, pasadas);
  const releido = await UV32.leerSatelites(c);
  assert.deepEqual(releido.satelites, satelites);
  assert.deepEqual(releido.pasadas, pasadas);
  assert.ok(releido.hecho > 0);
});

test('escribirSatelites(): más de 16 satélites se rechaza antes de tocar el cable', async () => {
  const c = canalFalso();
  await assert.rejects(
    () => UV32.escribirSatelites(c, Array.from({ length: 17 }, (_, i) => ({ nombre: 'S' + i, bajada: 0, subida: 0, tono: 0 })), []),
    /16/,
  );
  assert.equal(c.pedidos.length, 0);
});

test('ajustes: transmisión ancha (palabra 252): sin dato, apagada y prendida', () => {
  const w = new Uint16Array(512).fill(0xFFFF);
  assert.equal(UV32.ajCampos(w).txAncho, null);
  w[UV32.AJ_TXW] = 1;
  assert.equal(UV32.ajCampos(w).txAncho, false);
  w[UV32.AJ_TXW] = 2;
  assert.equal(UV32.ajCampos(w).txAncho, true);
});
