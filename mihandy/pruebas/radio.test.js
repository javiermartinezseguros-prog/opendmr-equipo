const test = require('node:test');
const assert = require('node:assert/strict');
const Radio = require('../radio.js');

function radioFalsa(recortar = 0) {
  const pedidos = [];
  let cola = [];
  return {
    pedidos,
    async escribir(p) {
      pedidos.push(p);
      const dir = (p[2] << 24) | (p[3] << 16) | (p[4] << 8) | p[5], n = (p[6] << 8) | p[7];
      cola = [0x52, n >> 8, n & 255, ...Array.from({ length: n - recortar }, (_, i) => (dir + i) & 255)];
    },
    async leer(n) {
      if (cola.length < n) throw new Error('sin respuesta');
      return Uint8Array.from(cola.splice(0, n));
    },
  };
}
test('arma el archivo y solo manda pedidos de lectura', async () => {
  const r = radioFalsa();
  const s = await Radio.leer(r);
  assert.equal(s.length, 14 + 0xAF000);
  assert.equal(s[14 + 0x20105], 0x05);
  assert.equal(s[14 + 0x10000], 0xFF);  // zona que no se lee
  assert.ok(r.pedidos.every((p) => p[0] === 0x52 && p[1] === 1 && p.length === 8));
});
test('si la radio corta, no entrega un archivo a medias', async () => {
  await assert.rejects(Radio.leer(radioFalsa(1)));
});
test('se puede detener', async () => {
  await assert.rejects(Radio.leer(radioFalsa(), () => {}, () => false), /detenida/);
});

function radioCompleta(img) {  // simula R, X y C sobre una memoria
  let cola = [], sector = null;
  const r = { pedidos: [], img,
    async escribir(p) {
      r.pedidos.push([p[0], p[1]]);
      const u = (i) => ((p[i] << 24) | (p[i + 1] << 16) | (p[i + 2] << 8) | p[i + 3]) >>> 0;
      if (p[0] === 0x52) { const d = u(2), n = (p[6] << 8) | p[7]; cola = [0x52, n >> 8, n & 255, ...img.subarray(d, d + n)]; return; }
      if (p[0] === 0x43) { cola = [45]; return; }
      cola = [p[0], p[1]];
      if (p[1] === 1) sector = img.slice(((p[2] << 16) | (p[3] << 8) | p[4]) * 4096, ((p[2] << 16) | (p[3] << 8) | p[4]) * 4096 + 4096), r.s = (p[2] << 16) | (p[3] << 8) | p[4];
      if (p[1] === 2) sector.set(p.subarray(8), u(2) % 4096);
      if (p[1] === 3) img.set(sector, r.s * 4096);
    },
    async leer(n) { if (cola.length < n) throw new Error('sin respuesta'); return Uint8Array.from(cola.splice(0, n)); },
  };
  return r;
}
const archivo = () => new Uint8Array(14 + 0xAF000).fill(0xFF);

test('escribe solo lo editado, con copia previa, y reinicia', async () => {
  const radio = radioCompleta(new Uint8Array(0xAF000).fill(0xFF));
  radio.img[0x6000] = 7;  // algo que la radio cambió y no se editó: se respeta
  const original = archivo(), nuevo = archivo();
  nuevo[14 + 0x3790] = 65; nuevo[14 + 0x20FFF] = 1; nuevo[14 + 0x21000] = 2;
  let copia = null;
  assert.equal((await Radio.escribir(radio, original, nuevo, (b) => { copia = b; })).escritos, 3);
  assert.deepEqual([radio.img[0x3790], radio.img[0x20FFF], radio.img[0x21000], radio.img[0x6000]], [65, 1, 2, 7]);
  assert.equal(copia[14 + 0x3790], 0xFF);
  assert.deepEqual(radio.pedidos.at(-1), [0x43, 6]);
});
test('si la radio cambió en lo editado, no escribe nada', async () => {
  const radio = radioCompleta(new Uint8Array(0xAF000).fill(0xFF));
  radio.img[0x3790] = 9;
  const nuevo = archivo(); nuevo[14 + 0x3790] = 65;
  await assert.rejects(Radio.escribir(radio, archivo(), nuevo, () => {}), /cambió/);
  assert.ok(!radio.pedidos.some((p) => p[0] === 0x58));
});
test('sin cambios no toca la radio', async () => {
  const radio = radioCompleta(new Uint8Array(0xAF000));
  assert.equal((await Radio.escribir(radio, archivo(), archivo(), () => {})).escritos, 0);
  assert.equal(radio.pedidos.length, 0);
});

test('registros: en orden, solo los de texto, y solo pedidos R', async () => {
  const mem = new Uint8Array(80 * 4096).fill(0xFF);
  const sector = (s, numero, tipo, texto) => mem.set([...Buffer.from('ODLG'), numero, 0, 0, 0, tipo.charCodeAt(0), 0, 0, 0, 0, 0, 0, 0, ...Buffer.from(texto)], s * 4096);
  sector(0, 2, 'T', 'segundo\n'); sector(3, 1, 'T', 'primero\n'); sector(4, 3, 'C', 'audio');
  let cola = [];
  const canal = { async escribir(p) { assert.deepEqual([p[0], p[1]], [0x52, 11]); const d = (((p[2] << 24) | (p[3] << 16) | (p[4] << 8) | p[5]) >>> 0) - 0x68C000, n = (p[6] << 8) | p[7]; cola = [0x52, n >> 8, n & 255, ...mem.subarray(d, d + n)]; },
    async leer(n) { return Uint8Array.from(cola.splice(0, n)); } };
  assert.equal(await Radio.registros(canal), 'primero\nsegundo\n');
});

test('mapas: se graban, se releen iguales y no salen de su zona', async () => {
  const mem = new Map();  // sector -> contenido
  let cola = [], s = 0, buf = null;
  const dir = (p, i) => ((p[i] << 24) | (p[i + 1] << 16) | (p[i + 2] << 8) | p[i + 3]) >>> 0;
  const sector = (n) => mem.get(n) || new Uint8Array(4096).fill(0xFF);
  const canal = { async escribir(p) {
    if (p[0] === 0x52) { assert.equal(p[1], 10); const d = dir(p, 2), n = (p[6] << 8) | p[7]; cola = [0x52, n >> 8, n & 255, ...sector(Math.floor(d / 4096)).subarray(d % 4096, d % 4096 + n)]; return; }
    cola = [p[0], p[1]];
    if (p[0] !== 0x58) { cola = [45]; return; }
    if (p[1] === 1) { const m = (p[2] << 16) | (p[3] << 8) | p[4]; assert.ok(m & 0x800000); s = m & 0x7FFFFF; assert.ok(s >= 0x800 && s < 0xBF0); buf = sector(s).slice(); }
    if (p[1] === 2) buf.set(p.subarray(8), dir(p, 2) % 4096);
    if (p[1] === 3) mem.set(s, buf);
  }, async leer(n) { return Uint8Array.from(cola.splice(0, n)); } };
  const zona = (largo, x) => { const z = new Uint8Array(largo).fill(x); z.set([79, 77, 80, 49, largo & 255, largo >> 8, 0, 0]); return z; };
  const zonas = [zona(5000, 1), zona(100, 2)];
  await Radio.escribirMapas(canal, zonas);
  const leidas = await Radio.leerMapas(canal);
  assert.deepEqual(leidas.map((z) => [...z]), zonas.map((z) => [...z]));
});
