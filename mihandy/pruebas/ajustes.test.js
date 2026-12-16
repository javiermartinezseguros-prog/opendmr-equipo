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
