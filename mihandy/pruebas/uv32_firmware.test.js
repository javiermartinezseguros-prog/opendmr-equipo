const test = require('node:test');
const assert = require('node:assert/strict');
const FW = require('../uv32_firmware.js');

test('crc16xmodem: vector conocido ("123456789" -> CRC-16/XMODEM)', () => {
  const bytes = Uint8Array.from(Buffer.from('123456789', 'ascii'));
  assert.equal(FW.crc16xmodem(bytes), 0x31C3);
});

function imagenDePrueba(bloques, ultimoParcial = 0) {
  const n = bloques * 1024 - ultimoParcial;
  const img = new Uint8Array(n);
  const dv = new DataView(img.buffer);
  dv.setUint32(0, 0x20004000, true);                    // puntero de pila: dentro de la RAM
  dv.setUint32(4, 0x08001001, true);                     // punto de entrada: impar, adentro del archivo
  for (let i = 8; i < n; i++) img[i] = i & 0xFF;
  return img;
}

test('validarImagen(): rechaza un archivo demasiado chico', () => {
  const r = FW.validarImagen(new Uint8Array(1024));
  assert.equal(r.sirve, false);
});

test('validarImagen(): rechaza un puntero de pila que no es de la RAM de este chip', () => {
  const img = imagenDePrueba(5);
  new DataView(img.buffer).setUint32(0, 0x08000000, true);  // una dirección de flash, no de RAM
  const r = FW.validarImagen(img);
  assert.equal(r.sirve, false);
  assert.match(r.motivo, /puntero de pila/);
});

test('validarImagen(): rechaza un punto de entrada fuera del archivo', () => {
  const img = imagenDePrueba(5);
  new DataView(img.buffer).setUint32(4, 0x08099999, true);
  const r = FW.validarImagen(img);
  assert.equal(r.sirve, false);
  assert.match(r.motivo, /punto de entrada/);
});

test('validarImagen(): acepta un archivo del tamaño y forma correctos', () => {
  const r = FW.validarImagen(imagenDePrueba(5));
  assert.equal(r.sirve, true);
  assert.equal(r.bloques, 5);
});

// ---- canal de prueba: contesta como el cargador de fábrica (docs/HARDWARE.md) ----
function respuesta(cmd, estado) {
  const cuerpo = Uint8Array.of(cmd, estado, 0, 0);
  const crc = FW.crc16xmodem(cuerpo);
  return Uint8Array.of(0xAA, cmd, estado, 0, 0, (crc >>> 8) & 255, crc & 255, 0xEF);
}
function fakeCanal({ fallarBloqueUnaVez = null, sinRespuestaBloque = null } = {}) {
  let cola = new Uint8Array(0);
  const encolar = (bytes) => { const j = new Uint8Array(cola.length + bytes.length); j.set(cola); j.set(bytes, cola.length); cola = j; };
  const recibidos = {};
  const yaFallo = new Set();
  return {
    recibidos,
    async escribir(bytes) {
      bytes = Uint8Array.from(bytes);
      const cmd = bytes[1], arg = bytes[2];
      if (cmd === 0x42) { encolar(respuesta(0x42, 0x06)); return; }         // "entrar": la radio recién prendió
      if (cmd === 0x01) { encolar(respuesta(0x01, 0x06)); return; }         // saludo
      if (cmd === 0x04) { encolar(respuesta(0x04, 0x06)); return; }         // cantidad de bloques
      if (cmd === 0x03) {                                                   // bloque k = arg
        const k = arg;
        if (sinRespuestaBloque === k) { return; }                           // no contesta nada (se perdió la respuesta)
        if (fallarBloqueUnaVez === k && !yaFallo.has(k)) { yaFallo.add(k); encolar(respuesta(0x03, 0xE3)); return; }
        recibidos[k] = bytes.slice(5, 5 + 1024);
        encolar(respuesta(0x03, 0x06));
        return;
      }
      if (cmd === 0x45) return;                                            // "terminar": la radio reinicia sin contestar
      throw new Error('fakeCanal: comando no esperado 0x' + cmd.toString(16));
    },
    vaciar() { cola = new Uint8Array(0); },
    async leerHasta(n, ms) {
      // en la prueba la respuesta ya está encolada antes de que esto se llame: no hace falta esperar de verdad
      const r = cola.slice(0, Math.min(n, cola.length)); cola = cola.slice(r.length); return r;
    },
    async cerrar() {},
  };
}

const TIEMPOS_RAPIDOS = { entrar: 500, saludo: 200, cantidad: 200, bloque: 200, terminar: 50, intentosBloque: 3 };

test('grabarImagen(): sube todos los bloques en orden, con el revuelto de docs/HARDWARE.md', async () => {
  const img = imagenDePrueba(6);
  const canal = fakeCanal();
  const avances = [];
  const r = await FW.grabarImagen(canal, img, { avanzar: (f) => avances.push(f), tiempos: TIEMPOS_RAPIDOS });
  assert.equal(r.bloques, 6);
  assert.equal(Object.keys(canal.recibidos).length, 6);
  // bloques 0, 1 y los dos últimos van tal cual (sin revolver)
  assert.deepEqual(canal.recibidos[0].subarray(8, 12), img.subarray(8, 12));
  assert.deepEqual(canal.recibidos[5].subarray(8, 12), img.subarray(5 * 1024 + 8, 5 * 1024 + 12));
  // el último bloque, parcial, se rellena con FF
  const ultimo = canal.recibidos[5];
  assert.equal(ultimo.length, 1024);
  assert.deepEqual(avances, [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1]);
});

test('grabarImagen(): un bloque que falla una vez (E3) se reintenta y se graba igual', async () => {
  const img = imagenDePrueba(5);
  const canal = fakeCanal({ fallarBloqueUnaVez: 3 });  // bloque 3 de 5: múltiplo de 3, va sin revolver
  const r = await FW.grabarImagen(canal, img, { tiempos: TIEMPOS_RAPIDOS });
  assert.equal(r.bloques, 5);
  assert.deepEqual(canal.recibidos[3].subarray(8, 20), img.subarray(3 * 1024 + 8, 3 * 1024 + 20));
});

test('grabarImagen(): un bloque sin respuesta nunca se da por grabado (no arriesga, avisa y para)', async () => {
  const img = imagenDePrueba(5);
  const canal = fakeCanal({ sinRespuestaBloque: 1 });
  await assert.rejects(() => FW.grabarImagen(canal, img, { tiempos: TIEMPOS_RAPIDOS }), /bloque 2 de 5/);
});

test('grabarImagen(): rechaza de entrada un archivo que no parece un firmware de UV-32', async () => {
  const canal = fakeCanal();
  await assert.rejects(() => FW.grabarImagen(canal, new Uint8Array(100), { tiempos: TIEMPOS_RAPIDOS }), /UV-32/);
  assert.equal(Object.keys(canal.recibidos).length, 0);  // ni intentó conectar
});
