const test = require('node:test');
const assert = require('node:assert/strict');
const CP = require('../codeplug.js');

function vacio() {  // imagen como memoria borrada
  const b = new Uint8Array(CP.CAB.length + CP.TAM).fill(0xFF);
  for (let i = 0; i < CP.CAB.length; i++) b[i] = CP.CAB.charCodeAt(i);
  return b;
}
const distintos = (a, b) => a.reduce((r, x, i) => (x === b[i] ? r : r.concat(i)), []);

test('abrir y guardar sin tocar deja el archivo igual', () => {
  const b = vacio();
  assert.deepEqual(CP.guardar(CP.abrir(b)), b);
});
test('rechaza un archivo que no es de la radio', () => {
  assert.throws(() => CP.abrir(new Uint8Array(10)));
});
test('canal nuevo: se lee lo que se escribió', () => {
  const cp = CP.abrir(vacio());
  const n = CP.agregarCanal(cp);
  Object.entries({ nombre: 'Córdoba', rx: '438,125', tx: 430.525, modo: 'DMR', potencia: 7, color: 3, ranura: 2, contacto: 4, grupo: 2 })
    .forEach(([k, v]) => CP.ponerCanal(cp, n, k, v));
  const c = CP.canal(cp, n);
  assert.deepEqual([c.nombre, c.rx, c.tx, c.modo, c.potencia, c.color, c.ranura, c.contacto, c.grupo],
    ['Cordoba', 438.125, 430.525, 'DMR', 7, 3, 2, 4, 2]);
  assert.deepEqual(CP.canales(cp), [1]);
});
test('todos los modos y subtonos vuelven igual', () => {
  const cp = CP.abrir(vacio());
  CP.agregarCanal(cp);
  for (const m of CP.MODOS) { CP.ponerCanal(cp, 1, 'modo', m); assert.equal(CP.canal(cp, 1).modo, m); }
  for (const t of ['88.5', '254.1', 'D023N', 'D754I', '']) { CP.ponerCanal(cp, 1, 'tonoTx', t); assert.equal(CP.canal(cp, 1).tonoTx, t); }
});
test('rechaza datos imposibles sin escribir nada', () => {
  const cp = CP.abrir(vacio());
  CP.agregarCanal(cp);
  const antes = CP.guardar(cp);
  for (const [k, v] of [['rx', 'abc'], ['rx', 2000], ['tonoRx', '12'], ['nombre', '  ']]) assert.throws(() => CP.ponerCanal(cp, 1, k, v));
  assert.deepEqual(CP.guardar(cp), antes);
});
test('cambiar un nombre solo toca los 16 bytes del nombre', () => {
  const cp = CP.abrir(vacio());
  CP.agregarCanal(cp);
  const antes = CP.guardar(cp);
  CP.ponerCanal(cp, 1, 'nombre', 'Otro');
  assert.ok(distintos(antes, CP.guardar(cp)).every((i) => i >= 14 + 0x3790 && i < 14 + 0x3790 + 16));
});
test('canal 129 cae en el segundo banco', () => {
  const cp = CP.abrir(vacio());
  for (let i = 0; i < 130; i++) CP.agregarCanal(cp);
  assert.equal(CP.canales(cp).length, 130);
  assert.equal(CP.canal(cp, 129).nombre, 'Canal 129');
});
test('quitar un canal lo saca de sus zonas', () => {
  const cp = CP.abrir(vacio());
  CP.agregarCanal(cp); CP.agregarCanal(cp);
  const z = CP.agregarZona(cp, 'Ciudad');
  CP.ponerZona(cp, z, { canales: [1, 2] });
  CP.quitarCanal(cp, 1);
  assert.deepEqual(CP.zonas(cp)[0].canales, [2]);
  assert.deepEqual(CP.canales(cp), [2]);
});
test('quitar un contacto limpia canales y listas', () => {
  const cp = CP.abrir(vacio());
  CP.agregarCanal(cp);
  const a = CP.agregarContacto(cp), b = CP.agregarContacto(cp);
  CP.ponerContacto(cp, a, 'id', 722); CP.ponerContacto(cp, a, 'ranura', 2);
  assert.deepEqual([CP.contactos(cp)[0].id, CP.contactos(cp)[0].ranura], [722, 2]);
  const g = CP.agregarGrupo(cp, 'Argentina');
  CP.ponerGrupo(cp, g, { contactos: [a, b] });
  CP.ponerCanal(cp, 1, 'contacto', a);
  CP.quitarContacto(cp, a);
  assert.equal(CP.canal(cp, 1).contacto, 0);
  assert.deepEqual(CP.grupos(cp)[0].contactos, [b]);
});
test('VFO, identidad y APRS se leen como se escriben', () => {
  const cp = CP.abrir(vacio());
  CP.ponerCanal(cp, CP.VFO_B, 'rx', 438.5);
  assert.equal(CP.canal(cp, CP.VFO_B).rx, 438.5);
  assert.deepEqual(CP.canales(cp), []);
  CP.ponerGeneral(cp, 'indicativo', 'lu0xxx'); CP.ponerGeneral(cp, 'idDmr', 7220000);
  assert.deepEqual(CP.general(cp), { indicativo: 'LU0XXX', idDmr: 7220000 });
  cp.m.set([65, 0xFF], 0x1588);
  CP.ponerAprs(cp, 1, 'via1', 'WIDE1'); CP.ponerAprs(cp, 1, 'ssid1', 1);
  assert.equal(CP.duplicarAprs(cp, 1), 2);
  assert.deepEqual([CP.aprs(cp)[1].via1, CP.aprs(cp)[1].ssid1], ['WIDE1', 1]);
});

test('ampliar a 80 canales por zona conserva las zonas y la radio lo reconoce', () => {
  const t = require('../codeplug.js');
  const cp = { m: new Uint8Array(t.TAM).fill(0xFF), porZona: 16 };
  for (let k = 0; k < 30; k++) t.agregarCanal(cp);
  for (const nombre of ['UNO', 'DOS', 'TRES']) t.ponerZona(cp, t.agregarZona(cp, nombre), { canales: [3, 1, 2] });
  const antes = t.zonas(cp);
  t.ampliarZonas(cp);
  assert.ok(cp.m[0x806F] <= 4);
  assert.deepEqual(t.zonas(cp), antes);
  t.ponerZona(cp, antes[1].i, { canales: Array.from({ length: 30 }, (_, k) => k + 1) });
  assert.equal(t.zonas(cp)[1].canales.length, 30);
  assert.equal(t.zonas(cp)[2].nombre, 'TRES');
});
