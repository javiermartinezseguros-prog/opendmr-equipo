const test = require('node:test');
const assert = require('node:assert/strict');
const SAT = require('../uv32_satelites.js');
const CATALOGO_SAT = require('../catalogo.js');

const ISS = CATALOGO_SAT.satelites.find((s) => s.nombre === 'ISS');

test('leerTle(): nombre y las dos líneas, en un bloque de a tres', () => {
  const texto = `ISS\n${ISS.l1}\n${ISS.l2}\n`;
  const r = SAT.leerTle(texto);
  assert.equal(r.length, 1);
  assert.equal(r[0].nombre, 'ISS');
  assert.equal(r[0].catalogo, 25544);
});

test('leerTle(): varios satélites pegados juntos, y líneas sin TLE de por medio se ignoran', () => {
  const texto = `Un comentario cualquiera\nISS\n${ISS.l1}\n${ISS.l2}\nAO-91\n${CATALOGO_SAT.satelites.find((s) => s.nombre === 'AO-91').l1}\n${CATALOGO_SAT.satelites.find((s) => s.nombre === 'AO-91').l2}\n`;
  const r = SAT.leerTle(texto);
  assert.equal(r.length, 2);
  assert.equal(r[1].nombre, 'AO-91');
});

test('parseExp(): el formato con exponente implícito de los TLE', () => {
  assert.ok(Math.abs(SAT.parseExp('94037-4') - 0.000094037) < 1e-9);
  assert.ok(Math.abs(SAT.parseExp('-12345-3') - -0.00012345) < 1e-9);
  assert.equal(SAT.parseExp('00000+0'), 0);
});

test('jday(): la época J2000.0 (2000-01-01 12:00 UTC) da el juliano de siempre', () => {
  const jd = SAT.jday(new Date(Date.UTC(2000, 0, 1, 12, 0, 0)));
  assert.ok(Math.abs(jd - 2451545.0) < 1e-6);
});

test('gmst(): en 24 h gira un poco más que una vuelta completa (día sideral vs. día solar)', () => {
  // gmst() devuelve un ángulo (0 a 2π): lo que se ve al comparar dos valores ya envueltos, un día de
  // por medio, es solo el sobrante por encima de la vuelta completa - unos 3m56s de la Tierra, ~0,9856°.
  const jd0 = SAT.jday(new Date());
  const a = SAT.gmst(jd0), b = SAT.gmst(jd0 + 1);
  let delta = b - a; while (delta < 0) delta += 2 * Math.PI;
  const esperado = (2 * Math.PI) / 365.25;  // la vuelta de más, de punta a punta de un año
  assert.ok(Math.abs(delta - esperado) < 0.001, 'avanzó ' + delta + ' rad de más en 24 h (se esperaba ' + esperado + ')');
});

test('elementosDeTle(): la inclinación y la excentricidad del TLE de la ISS, tal como figuran en las líneas', () => {
  const e = SAT.elementosDeTle(ISS.l1, ISS.l2);
  assert.ok(Math.abs((e.inclo * 180) / Math.PI - 51.6) < 1, 'inclinación ' + (e.inclo * 180) / Math.PI);
  assert.ok(e.ecco >= 0 && e.ecco < 0.01, 'excentricidad ' + e.ecco);
  assert.ok(e.epoca.getUTCFullYear() === 2026);
});

test('propagar(): la altura y la velocidad se mantienen físicamente sanas (órbita baja, circular) por varios días', () => {
  const e = SAT.elementosDeTle(ISS.l1, ISS.l2);
  const satrec = SAT.satrecInit(e);
  for (let dias = 0; dias <= 5; dias += 0.5) {
    const t = dias * 1440;
    const { pos, vel, r } = SAT.propagar(satrec, t);
    const altura = r - 6378.135;
    assert.ok(altura > 300 && altura < 500, `altura ${altura.toFixed(1)} km a los ${dias} días`);
    const vmag = Math.sqrt(vel[0] ** 2 + vel[1] ** 2 + vel[2] ** 2);
    assert.ok(vmag > 7.4 && vmag < 7.8, `velocidad ${vmag.toFixed(3)} km/s a los ${dias} días`);
    const rmag = Math.sqrt(pos[0] ** 2 + pos[1] ** 2 + pos[2] ** 2);
    assert.ok(Math.abs(rmag - r) < 1e-6);
  }
});

test('propagar(): después de una vuelta completa (un período orbital) vuelve cerca de donde empezó', () => {
  const e = SAT.elementosDeTle(ISS.l1, ISS.l2);
  const satrec = SAT.satrecInit(e);
  const periodoMin = (2 * Math.PI) / satrec.no;  // minutos: 2π sobre el movimiento medio recuperado
  const a = SAT.propagar(satrec, 0), b = SAT.propagar(satrec, periodoMin);
  const dist = Math.sqrt((a.pos[0] - b.pos[0]) ** 2 + (a.pos[1] - b.pos[1]) ** 2 + (a.pos[2] - b.pos[2]) ** 2);
  assert.ok(dist < 50, 'se alejó ' + dist.toFixed(1) + ' km en una vuelta (período ' + periodoMin.toFixed(1) + ' min)');
});

test('pasadas(): con el observador bajo la traza orbital, encuentra al menos una pasada en 3 días, con valores sanos', () => {
  const e = SAT.elementosDeTle(ISS.l1, ISS.l2);
  // posición directamente bajo el satélite en la época, para no depender de dónde ande dentro de 3 días:
  // igual, al ser casi polar (51.6°), cualquier latitud entre -51 y 51 pasa por encima tarde o temprano.
  const lat = -34.6, lon = -58.4;  // Buenos Aires, cae dentro de la franja que cubre la inclinación de la ISS
  const pases = SAT.pasadas(e, lat, lon, 0, 3, 0, 0);
  assert.ok(pases.length >= 1, 'no encontró ninguna pasada en 3 días');
  for (const p of pases) {
    assert.ok(p.maxel >= 0 && p.maxel <= 90);
    assert.ok(p.dur > 0 && p.dur < 1200, 'duración ' + p.dur + ' s');
    for (let i = 0; i < 9; i++) {
      assert.ok(p.az[i] >= 0 && p.az[i] <= 179);
      assert.ok(p.el[i] >= 0 && p.el[i] <= 90);
      assert.ok(p.rr[i] >= -127 && p.rr[i] <= 127);
    }
    // el punto más alto de la pasada (en algún lugar de las 9 muestras, o cerca) debería acercarse al maxel guardado
    assert.ok(Math.max(...p.el) <= p.maxel + 1);
  }
  // las pasadas no se superponen y están ordenadas en el tiempo
  for (let i = 1; i < pases.length; i++) assert.ok(pases[i].t >= pases[i - 1].t + pases[i - 1].dur);
});

test('calcularTodas(): arma los registros de satélite y de pasada listos para escribirSatelites()', () => {
  const ao91 = CATALOGO_SAT.satelites.find((s) => s.nombre === 'AO-91');
  const elegidos = [
    { nombre: 'ISS', bajada: ISS.bajada, subida: ISS.subida, tono: ISS.tono, l1: ISS.l1, l2: ISS.l2 },
    { nombre: 'AO-91', bajada: ao91.bajada, subida: ao91.subida, tono: ao91.tono, l1: ao91.l1, l2: ao91.l2 },
  ];
  const r = SAT.calcularTodas(elegidos, -34.6, -58.4, 0, 3, 0);
  assert.equal(r.satelites.length, 2);
  assert.equal(r.satelites[0].nombre, 'ISS');
  assert.equal(r.satelites[0].bajada, Math.round(ISS.bajada * 1e5));
  assert.ok(r.pases.length >= 1);
  for (const p of r.pases) assert.ok(p.sat === 0 || p.sat === 1);
  assert.equal(r.recortadas, false);
});

test('calcularTodas(): sin posición del observador, error claro antes de calcular nada', () => {
  const elegidos = [{ nombre: 'ISS', bajada: ISS.bajada, subida: ISS.subida, tono: ISS.tono, l1: ISS.l1, l2: ISS.l2 }];
  assert.throws(() => SAT.calcularTodas(elegidos, NaN, NaN, 0, 3, 0), /posición/);
});

test('calcularTodas(): más de 16 satélites se rechaza (lo que entra en el bloque del handy)', () => {
  const uno = { nombre: 'ISS', bajada: ISS.bajada, subida: ISS.subida, tono: ISS.tono, l1: ISS.l1, l2: ISS.l2 };
  assert.throws(() => SAT.calcularTodas(Array.from({ length: 17 }, () => uno), -34, -58, 0, 3, 0), /16/);
});
