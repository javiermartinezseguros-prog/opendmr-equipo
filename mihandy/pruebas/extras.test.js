const test = require('node:test');
const assert = require('node:assert/strict');
const AJ = require('../ajustes.js');
const EX = require('../extras.js');
const vacio = () => ({ m: new Uint8Array(0xAF000).fill(0xFF) });

test('frases: se guardan, se borran y respetan el máximo', () => {
  const cp = vacio();
  EX.ponerFrase(cp, 2, 'En camino');
  assert.equal(EX.frases(cp)[2], 'En camino');
  EX.ponerFrase(cp, 2, '');
  assert.equal(EX.frases(cp)[2], '');
  assert.throws(() => EX.ponerFrase(cp, 0, 'x'.repeat(64)));
});
test('satélites: órbita, frecuencias y borrado', () => {
  const cp = vacio(), d = AJ.bloque(cp, 3, 2520);
  cp.m.fill(0, d, d + 2520);
  cp.m.set(Buffer.from('ISS     '), d); cp.m.set(Buffer.from('SO-50   '), d + 100);
  const tle = EX.leerTle('ISS (ZARYA)\n1 25544U 98067A   26347.50000000  .00010000  00000-0  18000-3 0  9990\n2 25544  51.6400 100.0000 0005000 100.0000 260.0000 15.50000000 10009\n');
  assert.deepEqual(EX.actualizarOrbitas(cp, tle), { n: 1, faltan: ['SO-50'] });
  assert.equal(EX.satelites(cp)[0].fecha, '2026-12-13');
  EX.ponerSatelite(cp, 0, 'bajada', '437,800'); EX.ponerSatelite(cp, 0, 'tono', 67);
  assert.deepEqual([EX.satelites(cp)[0].bajada, EX.satelites(cp)[0].tono], [437.8, 67]);
  EX.quitarSatelite(cp, 0);
  assert.deepEqual(EX.satelites(cp).map((s) => s.nombre), ['SO-50']);
});
test('temas: recolorear, crear y quitar', () => {
  const cp = vacio();
  EX.ponerColor(cp, 3, 0, '#ff0000');
  assert.deepEqual([EX.temas(cp)[3].cambiado, EX.temas(cp)[3].colores[0]], [true, '#ff0000']);
  const id = EX.nuevoTema(cp, 1);
  EX.nombrarTema(cp, id, 'Campo');
  assert.equal(EX.temas(cp).at(-1).nombre, 'Campo');
  EX.quitarTema(cp, 3);
  assert.equal(EX.temas(cp)[3].cambiado, false);
  assert.equal(EX.temas(cp).at(-1).nombre, 'Campo');
  EX.quitarTema(cp, id);
  assert.equal(EX.temas(cp).length, 6);
});

test('catálogo: agrega sin repetir, con órbita, y no pasa de 25', () => {
  const CAT = require('../catalogo.js');
  const cp = vacio();
  const tres = CAT.satelites.slice(0, 3);
  assert.equal(EX.agregarSatelites(cp, tres), 3);
  assert.equal(EX.agregarSatelites(cp, tres), 0);
  assert.deepEqual(EX.satelites(cp).map((s) => [s.nombre, s.bajada, s.subida]), tres.map((e) => [e.nombre, e.bajada, e.subida]));
  assert.ok(EX.satelites(cp)[0].fecha.startsWith('2026'));
  assert.throws(() => EX.agregarSatelites(cp, CAT.satelites.slice(3, 40)), /25/);
  assert.equal(EX.satelites(cp).length, 3);
});
