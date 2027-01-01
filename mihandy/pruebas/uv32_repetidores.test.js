const test = require('node:test');
const assert = require('node:assert/strict');
const REPUV32 = require('../uv32_repetidores.js');

test('leer(): columnas típicas de un directorio de repetidoras (salida, entrada, tono, señal, posición)', () => {
  const csv = 'Callsign,Frequency,Input Freq,PL,Latitude,Longitude\n'
    + 'LU1ABC,146.520,146.520,CSQ,-34.6000,-58.3800\n'
    + 'LU2XYZ,446.000,441.000,100.0,-34.7000,-58.4000\n';
  const r = REPUV32.leer(csv);
  assert.equal(r.repetidoras.length, 2);
  assert.equal(r.descartadas.length, 0);
  const [a, b] = r.repetidoras;
  assert.equal(a.nombre, 'LU1ABC');
  assert.equal(a.f, Math.round(146.520 * 1e5));
  assert.equal(a.shift, 0);
  assert.equal(a.tone, 0);
  assert.equal(b.f, Math.round(446.000 * 1e5));
  assert.equal(b.shift, Math.round(-5 * 1e5));
  assert.ok(b.tone > 0 && Math.abs(require('../uv32.js').TONOS_CTCSS[b.tone - 1] - 100.0) < 0.01);
  assert.equal(a.lat, Math.round(-34.6000 * 600000));
  assert.equal(a.lon, Math.round(-58.3800 * 600000));
});

test('leer(): con corrimiento en vez de frecuencia de entrada, y con el nombre de columna entre paréntesis', () => {
  const csv = 'Call,Frequency (MHz),Offset (MHz),Tone (Hz),Lat,Long\nLU3DEF,440.000,5.000,88.5,-31.4,-64.2\n';
  const r = REPUV32.leer(csv);
  assert.equal(r.repetidoras.length, 1);
  assert.equal(r.repetidoras[0].shift, Math.round(5 * 1e5));
});

test('leer(): tab-separado también funciona', () => {
  const tsv = 'Call\tFrequency\tOffset\tTone\tLat\tLong\nLU4GHI\t147.000\t0.600\tCSQ\t-33.0\t-60.0\n';
  const r = REPUV32.leer(tsv);
  assert.equal(r.repetidoras.length, 1);
  assert.equal(r.repetidoras[0].nombre, 'LU4GHI');
});

test('leer(): sin columna de frecuencia de salida, error claro', () => {
  assert.throws(() => REPUV32.leer('Lat,Long\n-34,-58\n'), /frecuencia de salida/);
});

test('leer(): sin latitud/longitud, error claro (no sirven para «las más cercanas»)', () => {
  assert.throws(() => REPUV32.leer('Frequency,Offset\n146.520,0.600\n'), /latitud/);
});

test('leer(): una fila con un dato inválido se descarta, sin cortar las demás', () => {
  const csv = 'Call,Frequency,Offset,Lat,Long\nBUENA,146.520,0.600,-34,-58\nMALA,no-es-numero,0.600,-34,-58\n';
  const r = REPUV32.leer(csv);
  assert.equal(r.repetidoras.length, 1);
  assert.equal(r.repetidoras[0].nombre, 'BUENA');
  assert.equal(r.descartadas.length, 1);
  assert.equal(r.descartadas[0].fila, 3);
});

test('leer(): un tono que no es ninguno de los 50 CTCSS estándar se cuenta en "sinTono", sin descartar la fila', () => {
  const csv = 'Call,Frequency,Offset,Tone,Lat,Long\nLU5JKL,146.520,0.600,123.4,-34,-58\n';
  const r = REPUV32.leer(csv);
  assert.equal(r.repetidoras.length, 1);
  assert.equal(r.repetidoras[0].tone, 0);
  assert.equal(r.sinTono, 1);
});

test('leer(): nombre vacío o muy largo no rompe nada: se recorta a 6 y si falta se pone uno propio', () => {
  const csv = 'Call,Frequency,Offset,Lat,Long\nUNINOMBREMUYLARGO,146.520,0.600,-34,-58\n,146.600,0,-34,-58\n';
  const r = REPUV32.leer(csv);
  assert.equal(r.repetidoras[0].nombre.length, 6);
  assert.match(r.repetidoras[1].nombre, /^R\d+$/);
});

test('leer(): columnas de ENACOM tal cual (unidades entre corchetes, Subtono, Señal Distintiva, Latitud Sur/Longitud Oeste en grados-minutos-segundos)', () => {
  const tsv = 'Frecuencia de Salida [MHz]\tFrecuencia de Entrada [MHz]\tDiferencia en Frecuencia [MHz]\tSubtono [Hz]\tSeñal Distintiva\tTitular\tDomicilio\tNumero\tPiso\tDto.\tLocalidad\tProvincia\tLongitud Oeste\tLatitud Sur\n'
    + '29.67\t29.57\t-0.1\t0\tLU4HH\tRADIO CLUB CORDOBA\tDomingo Zipoli\t1866\t\t\tCórdoba\tCórdoba\t64°12´54"W\t31°21´56"S\n';
  const r = REPUV32.leer(tsv);
  assert.equal(r.descartadas.length, 0);
  assert.equal(r.repetidoras.length, 1);
  const rep = r.repetidoras[0];
  assert.equal(rep.nombre, 'LU4HH');
  assert.equal(rep.f, Math.round(29.67 * 1e5));
  assert.equal(rep.shift, Math.round((29.57 - 29.67) * 1e5));
  assert.equal(rep.tone, 0);
  const lonEsperada = -(64 + 12 / 60 + 54 / 3600), latEsperada = -(31 + 21 / 60 + 56 / 3600);
  assert.equal(rep.lon, Math.round(lonEsperada * 600000));
  assert.equal(rep.lat, Math.round(latEsperada * 600000));
});

test('aDecimal(): grados-minutos-segundos con N y E da positivo, con S y W da negativo', () => {
  assert.ok(Math.abs(REPUV32.aDecimal('31°21´56"S') - (-(31 + 21 / 60 + 56 / 3600))) < 1e-9);
  assert.ok(Math.abs(REPUV32.aDecimal('64°12´54"W') - (-(64 + 12 / 60 + 54 / 3600))) < 1e-9);
  assert.ok(Math.abs(REPUV32.aDecimal('10°30´0"N') - (10 + 30 / 60)) < 1e-9);
  assert.equal(REPUV32.aDecimal('-34.6'), -34.6);
});
