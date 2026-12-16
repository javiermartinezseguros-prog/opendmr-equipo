const test = require('node:test');
const assert = require('node:assert/strict');
const IDIOMAS = require('../idiomas.js');
const Radio = require('../radio.js');
const ES = require('../idioma_es.js');

test('español: se instala, se ve, se reemplaza en su casillero y se quita', async () => {
  const mem = new Uint8Array(0x300000).fill(0xFF);
  let cola = [], s = 0, buf = null;
  const dir = (p, i) => ((p[i] << 24) | (p[i + 1] << 16) | (p[i + 2] << 8) | p[i + 3]) >>> 0;
  const canal = { async escribir(p) {
    if (p[0] === 0x52) { const d = dir(p, 2), n = (p[6] << 8) | p[7]; cola = [0x52, n >> 8, n & 255, ...mem.subarray(d, d + n)]; return; }
    if (p[0] === 0x43) { cola = [45]; return; }
    cola = [p[0], p[1]];
    if (p[1] === 1) { s = ((p[2] << 16) | (p[3] << 8) | p[4]) & 0x7FFFFF; assert.ok(s >= 0x280 && s < 0x2A0); buf = mem.slice(s * 4096, s * 4096 + 4096); }
    if (p[1] === 2) buf.set(p.subarray(8), dir(p, 2) % 4096);
    if (p[1] === 3) mem.set(buf, s * 4096);
  }, async leer(n) { return Uint8Array.from(cola.splice(0, n)); } };
  const archivo = IDIOMAS.armar(ES);
  await Radio.ponerIdioma(canal, archivo, 'es');
  await Radio.ponerIdioma(canal, archivo, 'es');
  assert.deepEqual((await Radio.leerIdiomas(canal)).filter(Boolean), [{ casillero: 0, codigo: 'es', nombre: 'Español' }]);
  assert.deepEqual(mem.subarray(0x280000, 0x280000 + archivo.length), archivo);
  await Radio.quitarIdioma(canal, 0);
  assert.equal((await Radio.leerIdiomas(canal)).filter(Boolean).length, 0);
});
