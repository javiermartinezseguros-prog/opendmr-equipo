const test = require('node:test');
const assert = require('node:assert/strict');
const AJ = require('../ajustes.js');

const vacio = () => ({ m: new Uint8Array(0xAF000).fill(0xFF) });

test('sin personalizar, da los atajos de fábrica', () => {
  const cp = vacio(), l = AJ.atajos(cp);
  assert.equal(l.length, 27);
  assert.deepEqual(l.every((a) => a.porDefecto), true);
  const lock = l.find((a) => a.textId === 'TEXT_KEY_LOCK');
  assert.deepEqual([AJ.TECLAS[lock.tecla], lock.sk1, lock.sk2, lock.mantener], ['#', true, false, false]);
  const nuevo = l.find((a) => a.textId === 'TEXT_KEY_VFO_TO_NEW_CHANNEL');
  assert.equal(nuevo.tecla, AJ.SIN_TECLA);
});
test('poner, leer y restaurar un atajo', () => {
  const cp = vacio();
  AJ.ponerAtajo(cp, 1, { tecla: 9, sk1: false, sk2: false, mantener: false }); // "9" sola: ninguna acción la usa de fábrica
  const a = AJ.atajos(cp).find((x) => x.n === 1);
  assert.deepEqual([a.tecla, a.sk1, a.porDefecto], [9, false, false]);
  AJ.restaurarAtajo(cp, 1);
  assert.equal(AJ.atajos(cp).find((x) => x.n === 1).porDefecto, true);
});
test('asignar una tecla ya usada en una pantalla en común se la saca a la otra acción', () => {
  const cp = vacio();
  // TEXT_KEY_TG_SQUELCH_UP (n=7) usa de fábrica DERECHA sola, en ambas pantallas
  AJ.ponerAtajo(cp, 20, { tecla: 8, sk1: false, sk2: false, mantener: false }); // se la pide para APRS_TOGGLE (n=20)
  const l = AJ.atajos(cp);
  assert.equal(l.find((x) => x.n === 20).tecla, 8);
  assert.equal(l.find((x) => x.n === 7).tecla, AJ.SIN_TECLA); // perdió DERECHA
});
test('una acción de solo VFO no le saca la tecla a una de solo canal', () => {
  const cp = vacio();
  // ZONE_UP (n=12, solo canal) y TX_UP (n=14, solo VFO) comparten de fábrica ARRIBA+SK2
  AJ.ponerAtajo(cp, 12, { tecla: 16, sk1: false, sk2: true, mantener: false });
  assert.equal(AJ.atajos(cp).find((x) => x.n === 14).porDefecto, true);
});
test('restaurar todo vuelve a de fábrica', () => {
  const cp = vacio();
  AJ.ponerAtajo(cp, 1, { tecla: 16, sk1: false, sk2: false, mantener: false });
  AJ.restaurarAtajos(cp);
  assert.deepEqual(AJ.atajos(cp).every((a) => a.porDefecto), true);
});
