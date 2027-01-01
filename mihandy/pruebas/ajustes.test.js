const test = require('node:test');
const assert = require('node:assert/strict');
const AJ = require('../ajustes.js');
const Imagen = require('../imagen.js');

const conAjustes = () => { const m = new Uint8Array(0xAF000).fill(0xFF); m.fill(0, 0x604B, 0x604B + 108); m.set([0x7B, 0x47, 0, 0], 0x604B); return { m }; };
const tocados = (a, b) => a.reduce((r, x, i) => (x === b[i] ? r : r.concat(i)), []);

test('un ajuste cambia solo su byte o su bit', () => {
  const cp = conAjustes(), antes = cp.m.slice();
  AJ.ponerAjuste(cp, 'brilloDia', 80); AJ.ponerAjuste(cp, 'ampliada', true); AJ.ponerAjuste(cp, 'tonoFin', true);
  assert.deepEqual(tocados(antes, cp.m), [0x604B + 13, 0x604B + 38, 0x604B + 74]);
  assert.deepEqual([AJ.ajustes(cp).brilloDia, AJ.ajustes(cp).ampliada, AJ.ajustes(cp).tonoFin], [80, true, true]);
});
test('rechaza valores fuera de rango y archivos sin ajustes', () => {
  const cp = conAjustes();
  for (const [k, v] of [['brilloDia', 101], ['brilloDia', ''], ['squelchVhf', 0], ['potencia', 10]]) assert.throws(() => AJ.ponerAjuste(cp, k, v));
  assert.equal(AJ.ajustes({ m: new Uint8Array(0xAF000) }), null);
});
test('imagen: se guarda, se lee, se quita, y prende la pantalla de inicio', () => {
  const cp = conAjustes();
  const rgba = new Uint8ClampedArray(240 * 320 * 4).fill(255);
  for (let i = 0; i < 240 * 160 * 4; i += 4) rgba.set([0, 0, 0], i);
  const datos = Imagen.convertir(rgba);
  AJ.ponerImagen(cp, datos);
  assert.deepEqual([...AJ.imagen(cp)], [...datos]);
  const vuelta = Imagen.aRgba(AJ.imagen(cp));
  assert.deepEqual([vuelta[0], vuelta[vuelta.length - 4]], [0, 255]);
  assert.equal(AJ.ajustes(cp).inicio, true);
  AJ.quitarImagen(cp);
  assert.equal(AJ.imagen(cp), null);
});
test('frecuencias salteadas', () => {
  const cp = conAjustes();
  AJ.agregarSalto(cp, '145,2375'); AJ.agregarSalto(cp, 439); AJ.agregarSalto(cp, 439);
  assert.deepEqual(AJ.saltos(cp), [145.2375, 439]);
  AJ.quitarSalto(cp, 0);
  assert.deepEqual(AJ.saltos(cp), [439]);
});
test('radio FM comercial: bloqueada se guarda, se relee, y por defecto está en false', () => {
  const cp = conAjustes();
  assert.equal(AJ.fmBloqueada(cp), false);
  AJ.ponerFmBloqueada(cp, true);
  assert.equal(AJ.fmBloqueada(cp), true);
  AJ.ponerFmBloqueada(cp, false);
  assert.equal(AJ.fmBloqueada(cp), false);
});
test('ubicación fija: sin cargar (0x7F000000) da null, como en una radio recién salida de fábrica', () => {
  const cp = conAjustes();
  cp.m.set([0, 0, 0, 0x7F], 0x604B + 4); cp.m.set([0, 0, 0, 0x7F], 0x604B + 8);
  assert.equal(AJ.ubicacion(cp), null);
});
test('ubicación fija: se guarda y se relee igual, positiva y negativa', () => {
  const cp = conAjustes();
  AJ.ponerUbicacion(cp, -34.60368, -58.38157);  // Buenos Aires
  const u = AJ.ubicacion(cp);
  assert.ok(Math.abs(u.lat - -34.60368) < 0.00001);
  assert.ok(Math.abs(u.lon - -58.38157) < 0.00001);
  AJ.ponerUbicacion(cp, 51.5074, 0.1278);  // hemisferios opuestos, para probar el signo de los dos campos
  const u2 = AJ.ubicacion(cp);
  assert.ok(Math.abs(u2.lat - 51.5074) < 0.00001);
  assert.ok(Math.abs(u2.lon - 0.1278) < 0.00001);
});
test('ubicación fija: vacío la borra (vuelve a "sin cargar")', () => {
  const cp = conAjustes();
  AJ.ponerUbicacion(cp, -34.6, -58.4);
  assert.ok(AJ.ubicacion(cp));
  AJ.ponerUbicacion(cp, '', '');
  assert.equal(AJ.ubicacion(cp), null);
});
test('ubicación fija: rechaza fuera de rango y archivos sin ajustes', () => {
  const cp = conAjustes();
  assert.throws(() => AJ.ponerUbicacion(cp, 91, 0));
  assert.throws(() => AJ.ponerUbicacion(cp, 0, 181));
  assert.throws(() => AJ.ponerUbicacion({ m: new Uint8Array(0xAF000) }, 0, 0));
});
