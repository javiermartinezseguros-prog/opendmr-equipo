const test = require('node:test');
const assert = require('node:assert/strict');
const BL = require('../bootloader.js');

test('crc32: vector conocido ("123456789" -> CRC-32/ISO-HDLC)', () => {
  const bytes = Uint8Array.from(Buffer.from('123456789', 'ascii'));
  assert.equal(BL.crc32(bytes), 0xCBF43926);
});

test('queTiene reconoce OpenDMR, WaveX, Baofeng de fábrica y memoria sin marca', () => {
  const con = (texto) => { const b = new Uint8Array(64); Buffer.from(texto).copy(b); return b; };
  assert.equal(BL.queTiene(con('...DM-32UV...OpenDMR 0.12.8...')), 'OpenDMR para DM-32');
  assert.equal(BL.queTiene(con('algo WaveX DM-32 algo')), 'WaveX para DM-32');
  assert.equal(BL.queTiene(con('DM32.01.AB.123 resto')), 'Baofeng de fábrica DM32.01.AB.123');
  assert.equal(BL.queTiene(new Uint8Array(64).fill(0xFF)), null);
});

test('dumperBytes: el lector embebido no está vacío y es el mismo tamaño que tools/backup/dumper/dumper.bin', () => {
  assert.equal(BL.dumperBytes().length, 4676);
});

// ---- canal de prueba: contesta como el cargador + el lector subido, para probar la orquestación de verificar() ----
function fakeCanal(memoria, idPrograma, idDatos) {
  let cola = new Uint8Array(0);
  const encolar = (bytes) => { const j = new Uint8Array(cola.length + bytes.length); j.set(cola); j.set(bytes, cola.length); cola = j; };
  const canal = {
    async escribir(bytes) {
      bytes = Uint8Array.from(bytes);
      if (bytes[0] === 0x02 && bytes[1] === 0x18) { encolar(Uint8Array.of(0x02, 0x05, 0x00, 0x03)); return; }  // bloque del lector
      if (bytes[0] === 0x02 && bytes[1] === 0x1B) {  // salto al lector: acepta y ya contesta "hola"
        encolar(Uint8Array.of(0x02, 0x05, 0x00, 0x03));
        encolar(Uint8Array.from([...Buffer.from('DMP1'), 0x00, 0x2E]));  // divisor 46 (115200 "de fábrica")
        return;
      }
      if (bytes[0] === 0x02 && bytes[1] === 0x14) return;  // BOOT_ANSWER: el cargador no contesta nada
      if (bytes[0] === 0x53) { encolar(Uint8Array.of(0x53)); return; }  // 'S'
      if (bytes[0] === 0x48) { encolar(Uint8Array.from([...Buffer.from('DMP1'), 0x00, 0x2E])); return; }  // 'H'
      if (bytes[0] === 0x59) { encolar(Uint8Array.of(0x59)); return; }  // 'Y'
      if (bytes[0] === 0x49) { encolar(Uint8Array.from([0x49, ...(bytes[1] === BL.CHIPS.programa ? idPrograma : idDatos)])); return; }  // 'I'
      if (bytes[0] === 0x52) {  // 'R' chip addr(4) count(4)
        const addr = (bytes[2] << 24 | bytes[3] << 16 | bytes[4] << 8 | bytes[5]) >>> 0;
        const count = (bytes[6] << 24 | bytes[7] << 16 | bytes[8] << 8 | bytes[9]) >>> 0;
        for (let i = 0; i < count; i++) {
          const o = addr + i * 4096, datos = memoria.subarray(o, o + 4096), c = BL.crc32(datos);
          encolar(Uint8Array.of(0x44));
          encolar(datos);
          encolar(Uint8Array.of((c >>> 24) & 255, (c >>> 16) & 255, (c >>> 8) & 255, c & 255));
        }
        return;
      }
      throw new Error('fakeCanal: pedido no esperado, primer byte 0x' + bytes[0].toString(16));
    },
    async leer(n) {
      if (cola.length < n) throw new Error('fakeCanal: faltan bytes para leer ' + n + ' (hay ' + cola.length + ')');
      const r = cola.slice(0, n); cola = cola.slice(n); return r;
    },
    async reabrir() { return canal; },  // en la prueba no hace falta simular el cambio de velocidad real
    async cerrar() {},
  };
  // lo primero que "ve" el cargador al prender la radio: la señal fija de arranque
  encolar(Uint8Array.of(0x02, 0x24, 0x00, 0x03));
  return canal;
}

test('verificar(): handy compatible con OpenDMR ya instalado', async () => {
  const memoria = new Uint8Array(1 << 20).fill(0xFF);
  Buffer.from('DM-32UV OpenDMR 0.12.8').copy(memoria, 0x2000);
  const canal = fakeCanal(memoria, [0xEF, 0x40, 0x15], [0xC8, 0x40, 0x18]);
  const r = await BL.verificar(canal);
  assert.equal(r.compatible, true);
  assert.equal(r.memoriaProgramaOk, true);
  assert.equal(r.memoriaDatosOk, true);
  assert.equal(r.firmwareActual, 'OpenDMR para DM-32');
});

test('verificar(): memoria de datos no compatible, no se instala', async () => {
  const memoria = new Uint8Array(1 << 20).fill(0xFF);
  const canal = fakeCanal(memoria, [0xEF, 0x40, 0x15], [0xC8, 0x11, 0x22]);  // no está en DATOS_OK
  const r = await BL.verificar(canal);
  assert.equal(r.compatible, false);
  assert.equal(r.memoriaDatosOk, false);
  assert.match(r.motivo, /no se puede instalar/i);
});

test('verificar(): memorias compatibles pero sin ninguna marca de DM-32 conocida', async () => {
  const memoria = new Uint8Array(1 << 20).fill(0xFF);  // ninguna marca
  const canal = fakeCanal(memoria, [0xEF, 0x40, 0x15], [0xC8, 0x40, 0x18]);
  const r = await BL.verificar(canal);
  assert.equal(r.compatible, true);
  assert.equal(r.firmwareActual, null);
  assert.match(r.motivo, /no encuentro ninguna marca/i);
});
