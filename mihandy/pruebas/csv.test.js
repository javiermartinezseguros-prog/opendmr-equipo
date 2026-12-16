const test = require('node:test');
const assert = require('node:assert/strict');
const CP = require('../codeplug.js');
const CSV = require('../csv.js');
const vacio = () => ({ m: new Uint8Array(CP.TAM).fill(0xFF), porZona: 16 });

test('lo exportado se importa igual en un archivo vacío', () => {
  const a = vacio();
  const c = CP.agregarContacto(a); CP.ponerContacto(a, c, 'nombre', 'Local, 9'); CP.ponerContacto(a, c, 'id', 9);
  const g = CP.agregarGrupo(a, 'Argentina'); CP.ponerGrupo(a, g, { contactos: [c] });
  CP.agregarCanal(a); CP.agregarCanal(a);
  for (const [k, v] of [['modo', 'DMR'], ['contacto', c], ['grupo', g], ['ranura', 2], ['color', 7], ['potencia', 10]]) CP.ponerCanal(a, 1, k, v);
  CP.ponerCanal(a, 2, 'tonoTx', '88.5'); CP.ponerCanal(a, 2, 'soloRx', true);
  CP.ponerZona(a, CP.agregarZona(a, 'Ciudad'), { canales: [2, 1] });
  const { cp: b, cuenta } = CSV.importar(vacio(), Object.values(CSV.exportar(a)).reverse());
  assert.deepEqual(cuenta, { contactos: 1, listas: 1, canales: 2, zonas: 1 });
  for (const f of ['canales', 'zonas', 'contactos', 'grupos']) assert.deepEqual(CP[f](b), CP[f](a));
  assert.deepEqual([1, 2].map((n) => CP.canal(b, n)), [1, 2].map((n) => CP.canal(a, n)));
});
test('una fila mala no importa nada', () => {
  const a = vacio(), antes = a.m.slice();
  assert.throws(() => CSV.importar(a, ['Channel Number,Channel Name,Channel Type,Rx Frequency,Tx Frequency\n1,Bien,Analogue,145.5,145.5\n2,Mal,Analogue,xx,145.5\n']), /fila 3/);
  assert.deepEqual(a.m, antes);
});
