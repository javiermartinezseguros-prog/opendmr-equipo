const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../firmware.js');

const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = (n) => [(n >>> 8) & 255, n & 255];
const leerU32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const contiene = (bytes, marca) => {
  for (let i = 0; i + marca.length <= bytes.length; i++) { let ok = true; for (let j = 0; j < marca.length; j++) if (bytes[i + j] !== marca[j]) { ok = false; break; } if (ok) return i; }
  return -1;
};

test('updaterBytes: el instalador embebido es del tamaño de tools/debug/updater/updater.bin', () => {
  assert.equal(F.updaterBytes().length, 3132);
});

// ---- radio simulada: "estado" compartido entre reaperturas (reabrir), como el mismo puerto físico ----
function estadoFalso() {
  return { memoria: new Map(), reinicios: 0, corromper: new Set() };
}
function canalFalso(estado) {
  let cola = new Uint8Array(0);
  const encolar = (bytes) => { const j = new Uint8Array(cola.length + bytes.length); j.set(cola); j.set(Uint8Array.from(bytes), cola.length); cola = j; };
  return {
    async escribir(bytes) {
      bytes = Uint8Array.from(bytes);
      const b0 = bytes[0], b1 = bytes[1];
      if (b0 === 0x44 && b1 === 0x55 && bytes[2] === 0x55 && bytes[3] === 0x50) {  // 'DUUPD!'
        encolar([0x44, 0x55, 1]);  // 'DU' + no-transmitiendo
        encolar([0x55, 0x50, 0x4C, 0x31, ...u32(0x44400), ...u32(0x44400 + 3496 + 256 + 100)]);  // 'UPL1'+área+tamaño
        return;
      }
      if (b0 === 0x4C) { encolar([0x4B]); return; }  // 'L' -> 'K'
      if (b0 === 0x4A) { encolar([0x4A]); encolar([0x55, 0x50, 0x44, 0x31]); return; }  // 'J' -> 'J' + 'UPD1'
      if (b0 === 0x53) { encolar([0x53]); return; }  // 'S' -> 'S'
      if (b0 === 0x48) { encolar([0x55, 0x50, 0x44, 0x31]); return; }  // 'H' -> 'UPD1'
      if (b0 === 0x59) { encolar([0x59]); return; }  // 'Y' -> 'Y'
      if (b0 === 0x43) {  // 'C' dirección(4)
        const dir = leerU32(bytes, 1), datos = estado.memoria.get(dir) || new Uint8Array(4096).fill(0xFF);
        encolar([0x43, ...u32(F.crc32(datos))]); return;
      }
      if (b0 === 0x57) {  // 'W' dirección(4) datos(4096) crc(4)
        const dir = leerU32(bytes, 1);
        let datos = bytes.slice(5, 5 + 4096);
        if (estado.corromper.has(dir)) { datos = Uint8Array.from(datos); datos[0] ^= 0xFF; }  // sector "pegado": nunca graba bien
        estado.memoria.set(dir, datos);
        encolar([0x4B]); return;  // 'K' (la radio dice que grabó, aunque haya quedado corrompido)
      }
      if (b0 === 0x50) { encolar([0x50]); return; }  // 'P'
      if (b0 === 0x42) { estado.reinicios++; encolar([0x42]); return; }  // 'B'
      if (b0 === 0x44 && b1 === 0x74) { encolar([0x44, 0x74]); return; }  // 'Dt'
      if (b0 === 0x44 && b1 === 0x56) { encolar([0x44, 0x56]); return; }  // 'DV'
      throw new Error('canalFalso: pedido no esperado 0x' + b0.toString(16));
    },
    async leer(n) { if (cola.length < n) throw new Error('canalFalso: faltan bytes (quiere ' + n + ', hay ' + cola.length + ')'); const r = cola.slice(0, n); cola = cola.slice(n); return r; },
    async tras(marca, n) { const i = contiene(cola, marca); if (i < 0) throw new Error('canalFalso: no encuentro la marca esperada'); const r = cola.slice(i + marca.length, i + marca.length + n); cola = cola.slice(i + marca.length + n); return r; },
    vaciar() { cola = new Uint8Array(0); },
    async reabrir() { return canalFalso(estado); },
    async cerrar() {},
  };
}
function imagenDePrueba(sectores = 2) {
  const SECTOR = 4096, bytes = new Uint8Array(sectores * SECTOR).fill(0xAB);
  const marca = Buffer.from('DM32-SERIAL-UPDATE-LOADER-1');
  bytes.set(marca, 100);
  return bytes;
}

test('actualizar(): graba todos los sectores (ninguno coincidía) y reinicia una sola vez', async () => {
  const estado = estadoFalso(), canal = canalFalso(estado);
  const imagen = imagenDePrueba(3);
  const r = await F.actualizar(canal, imagen);
  assert.equal(r.sectoresTotales, 3);
  assert.equal(r.sectoresEscritos, 3);
  assert.equal(estado.reinicios, 1);
  // lo que quedó "grabado" en la radio simulada es igual a la imagen, sector por sector
  for (let i = 0; i < 3; i++) assert.deepEqual(Array.from(estado.memoria.get(0xC000 + i * 4096)), Array.from(imagen.subarray(i * 4096, (i + 1) * 4096)));
});

test('actualizar(): si ya estaba grabado igual, no reescribe ese sector', async () => {
  const estado = estadoFalso(), canal = canalFalso(estado);
  const imagen = imagenDePrueba(2);
  estado.memoria.set(0xC000, Uint8Array.from(imagen.subarray(0, 4096)));  // el primer sector ya está puesto
  const r = await F.actualizar(canal, imagen);
  assert.equal(r.sectoresEscritos, 1);  // solo el segundo
});

test('actualizar(): un sector que nunca graba bien corta todo y NO reinicia la radio', async () => {
  const estado = estadoFalso(), canal = canalFalso(estado);
  estado.corromper.add(0xC000 + 4096);  // el segundo sector siempre sale mal
  const imagen = imagenDePrueba(3);
  await assert.rejects(() => F.actualizar(canal, imagen), /distintos/);
  assert.equal(estado.reinicios, 0);
});

test('actualizar(): rechaza un archivo que no tiene el cargador por cable, sin tocar la radio', async () => {
  const canalQueNuncaDeberiaUsarse = { escribir: async () => { throw new Error('no debería escribir nada'); } };
  const imagen = new Uint8Array(4096).fill(0xFF);  // sin la marca DM32-SERIAL-UPDATE-LOADER-1
  await assert.rejects(() => F.actualizar(canalQueNuncaDeberiaUsarse, imagen), /cargador por cable/);
});

test('actualizar(): rechaza un archivo demasiado grande para la memoria', async () => {
  const canalQueNuncaDeberiaUsarse = { escribir: async () => { throw new Error('no debería escribir nada'); } };
  const SECTOR = 4096, grande = new Uint8Array(0x100000).fill(0xAB);  // ocupa todo 0x100000: + FLASH_BASE se pasa
  grande.set(Buffer.from('DM32-SERIAL-UPDATE-LOADER-1'), 100);
  await assert.rejects(() => F.actualizar(canalQueNuncaDeberiaUsarse, grande), /demasiado grande/);
});
