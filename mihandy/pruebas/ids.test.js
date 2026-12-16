const test = require('node:test');
const assert = require('node:assert/strict');
const IDS = require('../ids.js');
const filas = [['RADIO_ID', 'CALLSIGN', 'FIRST_NAME', 'LAST_NAME'], ['7220002', 'LU2B', 'José', 'Pérez'], ['3100001', 'W1A', 'Ann', ''], ['7220001', 'LU1A', 'Ana', 'Gomez']];
// la misma decodificación que decode_text() del firmware
function leer(b, i) {
  const rl = b[3] - 0x4A, a = 12 + i * rl, L = ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.';
  let t = '';
  for (let o = a + 3; o < a + rl; o += 3) {
    const [x, y, z] = b.subarray(o, o + 3), n = a + rl - o;
    t += L[x >> 2]; if (n > 1) t += L[((x & 3) << 4) + (y >> 4)]; if (n > 2) t += L[((y & 15) << 2) + (z >> 6)] + L[z & 63];
  }
  return [b[a] | (b[a + 1] << 8) | (b[a + 2] << 16), t.trimEnd()];
}
test('filtra por prefijo, ordena por ID y el firmware lo puede leer', () => {
  const b = IDS.armar(IDS.elegir(filas, '722'));
  assert.equal(String.fromCharCode(...b.subarray(0, 3)), 'IdN');
  assert.equal(b[8], 2);
  assert.deepEqual([leer(b, 0), leer(b, 1)], [[7220001, 'LU1A Ana Gomez'], [7220002, 'LU2B Jose Perez']]);
});
test('rechaza un archivo que no es la lista', () => assert.throws(() => IDS.elegir([['a', 'b']], '722')));

test('lista mundial: se arma, se graba entera y se saltea lo que ya está', async () => {
  const M = require('../ids_mundial.js'), Radio = require('../radio.js');
  const csv = [['RADIO_ID', 'CALLSIGN', 'FIRST_NAME', 'LAST_NAME', 'CITY', 'STATE', 'COUNTRY']];
  for (let i = 0; i < 600; i++) csv.push([String(7220000 + i), 'LU' + (i % 9) + 'AB', 'Ana', '', 'Quilmes', 'Buenos Aires', 'Argentina']);
  const base = M.armar(csv);
  assert.equal(base.personas, 600);
  assert.equal(base.base + base.cuerpo.length, M.CABECERA);
  const mem = new Uint8Array(0x900000).fill(0xFF);
  let cola = [], s = 0, buf = null;
  const dir = (p, i) => ((p[i] << 24) | (p[i + 1] << 16) | (p[i + 2] << 8) | p[i + 3]) >>> 0;
  const canal = { async escribir(p) {
    if (p[0] === 0x44) { const d = dir(p, 2), c = M.crc32(mem.subarray(d, d + 4096)); cola = [0x44, 0x4B, c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255, c & 255]; return; }
    if (p[0] === 0x43) { cola = [45]; return; }
    cola = [p[0], p[1]];
    if (p[1] === 1) { s = (p[2] << 16) | (p[3] << 8) | p[4]; buf = mem.slice(s * 4096, s * 4096 + 4096); }
    if (p[1] === 2) buf.set(p.subarray(8), dir(p, 2) % 4096);
    if (p[1] === 3) mem.set(buf, s * 4096);
  }, async leer(n) { return Uint8Array.from(cola.splice(0, n)); } };
  assert.equal(await Radio.escribirMundial(canal, base, M.crc32), base.cuerpo.length / 4096);
  assert.deepEqual(mem.slice(base.base, M.CABECERA), base.cuerpo);
  assert.equal(String.fromCharCode(...mem.subarray(M.CABECERA, M.CABECERA + 4)), 'ODID');
  assert.equal(await Radio.escribirMundial(canal, base, M.crc32), 0);
});
