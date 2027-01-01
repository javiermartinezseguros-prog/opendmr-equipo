const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ENACOM = require('../enacom.js');
const REPUV32 = require('../uv32_repetidores.js');

// Una muestra real de "Estaciones repetidoras autorizadas" (enacom.gob.ar), bajada el 30/12/2026.
const MUESTRA = path.join(__dirname, 'fixtures', 'enacom_repetidoras_muestra.xlsx');

test('leerXlsx(): arma un TSV con el encabezado y los datos de ENACOM tal cual, listo para REPUV32.leer()', async () => {
  const bytes = new Uint8Array(fs.readFileSync(MUESTRA));
  const tsv = await ENACOM.leerXlsx(bytes);
  const lineas = tsv.split('\n');
  assert.equal(lineas[0], 'Frecuencia de Salida [MHz]\tFrecuencia de Entrada [MHz]\tDiferencia en Frecuencia [MHz]\tSubtono [Hz]\tSeñal Distintiva\tTitular\tDomicilio\tNumero\tPiso\tDto.\tLocalidad\tProvincia\tLongitud Oeste\tLatitud Sur');
  assert.equal(lineas.length, 259);  // encabezado + 258 repetidoras de esta muestra

  const r = REPUV32.leer(tsv);
  assert.equal(r.descartadas.length, 0);
  assert.equal(r.repetidoras.length, 258);

  const primera = r.repetidoras[0];
  assert.equal(primera.nombre, 'LU4HH');
  assert.equal(primera.f, Math.round(29.67 * 1e5));
  assert.equal(primera.shift, Math.round(-0.1 * 1e5));
  assert.equal(primera.tone, 0);
  const lonEsperada = -(64 + 12 / 60 + 54 / 3600), latEsperada = -(31 + 21 / 60 + 56 / 3600);
  assert.ok(Math.abs(primera.lon - Math.round(lonEsperada * 600000)) <= 1);
  assert.ok(Math.abs(primera.lat - Math.round(latEsperada * 600000)) <= 1);
});

test('distanciaKm(): cero entre el mismo punto, y Córdoba-CABA da algo cercano a lo real (~650 km)', () => {
  assert.equal(ENACOM.distanciaKm(-31.4, -64.18, -31.4, -64.18), 0);
  const d = ENACOM.distanciaKm(-31.4201, -64.1888, -34.6037, -58.3816);
  assert.ok(d > 600 && d < 720, 'esperaba entre 600 y 720 km, dio ' + d);
});

test('leerXlsx(): un archivo que no es un .xlsx da un error claro, no una excepción rara', async () => {
  await assert.rejects(() => ENACOM.leerXlsx(new Uint8Array([1, 2, 3, 4])), /\.xlsx/);
});
