/* Satélites para el UV-32 (SAXB, 0x1A8000 del firmware, src/main.c): a diferencia del DM-32UV (que guarda
   el TLE y calcula las pasadas él solo, satellite.c), el chip del UV-32 no tiene ni punto flotante ni
   división por hardware (docs/HARDWARE.md) y no puede calcular una órbita: por eso el firmware solo
   interpola 9 muestras ya calculadas por pasada (acimut, elevación, velocidad radial) - el trabajo que
   hacía wavexradio.com/satellites, acá hecho en la PC, sin internet, con el TLE que ya trae el catálogo
   (catalogo.js) o uno pegado a mano.

   OJO: esto es un propagador simplificado (elementos keplerianos con el arrastre secular J2 de SGP4 -
   nodo, argumento del perigeo y anomalía media - más el frenado atmosférico de primer orden, bstar). No
   es el SGP4 completo: le faltan las correcciones periódicas de corto y largo plazo (son chicas: unos
   pocos km). Para los próximos días, con un TLE fresco, alcanza para apuntar la antena y saber cuándo
   esperar la pasada; no se verificó todavía contra un rastreador de verdad (no hay internet acá para
   comparar). Antes de usarlo en una pasada real, convendría chequear un horario contra alguno conocido. */
(function (raiz) {
  'use strict';
  const UV32 = typeof module !== 'undefined' ? require('./uv32.js') : raiz.UV32;

  // ---- constantes canónicas de SGP4 (WGS-72, las mismas que usan los TLE de NORAD) ----
  const XKE = 0.0743669161331734132;          // sqrt(mu) en radios terrestres^1.5 por minuto
  const J2 = 0.001082616, J4 = -0.00000165597;
  const X2O3 = 2 / 3;
  const RE_KM = 6378.135;                     // radio ecuatorial WGS-72 (unidad canónica = 1)
  const OMEGA_TIERRA = 7.2921159e-5;          // rad/s, rotación sideral terrestre

  // ---- TLE: lectura de texto pegado y de los campos que hacen falta ----
  function leerTle(texto) {
    const lineas = String(texto).split(/\r?\n/).map((x) => x.trimEnd()).filter(Boolean);
    const bloques = [];
    for (let i = 0; i < lineas.length; i++) {
      if (lineas[i].startsWith('1 ') && lineas[i + 1] && lineas[i + 1].startsWith('2 ')
        && lineas[i].length >= 68 && lineas[i + 1].length >= 68) {
        const nombre = i > 0 && !/^[12] /.test(lineas[i - 1]) ? lineas[i - 1].trim() : '';
        bloques.push({ nombre, catalogo: parseInt(lineas[i].slice(2, 7), 10), l1: lineas[i], l2: lineas[i + 1] });
      }
    }
    return bloques;
  }

  // campos con exponente implícito de los TLE, tipo "94037-4" = 0.94037e-4, o "-12345+0" = -0.12345
  function parseExp(s) {
    s = s.trim();
    if (!s) return 0;
    const expSigno = s.slice(-2, -1), expDigito = s.slice(-1);
    let mant = s.slice(0, -2), signo = 1;
    if (mant[0] === '-') { signo = -1; mant = mant.slice(1); } else if (mant[0] === '+' || mant[0] === ' ') mant = mant.slice(1);
    return signo * parseFloat('0.' + mant) * Math.pow(10, (expSigno === '-' ? -1 : 1) * parseInt(expDigito, 10));
  }

  function elementosDeTle(l1, l2) {
    const anio2 = parseInt(l1.slice(18, 20), 10), anio = anio2 < 57 ? 2000 + anio2 : 1900 + anio2;
    const diaFrac = parseFloat(l1.slice(20, 32));
    const epoca = new Date(Date.UTC(anio, 0, 1) + (diaFrac - 1) * 86400000);
    const bstar = parseExp(l1.slice(53, 61));
    const inclo = (parseFloat(l2.slice(8, 16)) * Math.PI) / 180;
    const nodeo = (parseFloat(l2.slice(17, 25)) * Math.PI) / 180;
    const ecco = parseFloat('0.' + l2.slice(26, 33).trim());
    const argpo = (parseFloat(l2.slice(34, 42)) * Math.PI) / 180;
    const mo = (parseFloat(l2.slice(43, 51)) * Math.PI) / 180;
    const no_kozai = (parseFloat(l2.slice(52, 63)) * 2 * Math.PI) / 1440;  // rev/día -> rad/min
    const catalogo = parseInt(l1.slice(2, 7), 10);
    if (!(no_kozai > 0) || !(ecco >= 0 && ecco < 1) || isNaN(inclo) || isNaN(epoca.getTime())) throw new Error('Ese TLE no se puede leer.');
    return { epoca, bstar, inclo, nodeo, ecco, argpo, mo, no_kozai, catalogo };
  }

  // ---- inicialización (una vez por satélite y por TLE): recupera el semieje "verdadero" y las tasas
  //      seculares de precesión (nodo, perigeo, anomalía media) y de frenado atmosférico (bstar) ----
  function satrecInit(elem) {
    const { no_kozai, ecco, inclo, nodeo, argpo, mo, bstar } = elem;
    const cosio = Math.cos(inclo), sinio = Math.sin(inclo);
    const theta2 = cosio * cosio, theta4 = theta2 * theta2;
    const x3thm1 = 3 * theta2 - 1;
    const betao2 = 1 - ecco * ecco, betao = Math.sqrt(betao2);

    const ak = Math.pow(XKE / no_kozai, X2O3);
    const d1 = (0.75 * J2 * x3thm1) / (betao * betao2);
    let delP = d1 / (ak * ak);
    const adel = ak * (1 - delP * delP - (delP * (1 / 3 + (134 * delP * delP) / 81)));
    delP = d1 / (adel * adel);
    const no = no_kozai / (1 + delP);
    const ao = Math.pow(XKE / no, X2O3);

    const con42 = 1 - 5 * theta2, con41 = -con42 - theta2 - theta2;
    const pinvsq = 1 / ((ao * betao2) * (ao * betao2));

    // frenado atmosférico de primer orden (alcanza para perigeos de cientos de km, como cualquier
    // satélite activo de radioaficionados; el ajuste de perigeo bajo del SGP4 completo no hace falta acá)
    const s4 = 78 / RE_KM + 1, qzms2t = Math.pow((120 - 78) / RE_KM, 4);
    const tsi = 1 / (ao - s4);
    const eta = ao * ecco * tsi, etasq = eta * eta, eeta = ecco * eta;
    const psisq = Math.abs(1 - etasq);
    const coef1 = (qzms2t * Math.pow(tsi, 4)) / Math.pow(psisq, 3.5);
    const c2 = coef1 * no * (ao * (1 + 1.5 * etasq + eeta * (4 + etasq))
      + ((0.375 * J2 * tsi) / psisq) * x3thm1 * (8 + 3 * etasq * (8 + etasq)));
    const c1 = bstar * c2;
    const c4 = 2 * no * coef1 * ao * betao2 * (eta * (2 + 0.5 * etasq) + ecco * (0.5 + 2 * etasq));

    const temp1 = 1.5 * J2 * pinvsq * no, temp2 = 0.5 * temp1 * J2 * pinvsq, temp3 = -0.46875 * J4 * pinvsq * pinvsq * no;
    const mdot = no + 0.5 * temp1 * betao * x3thm1 + 0.0625 * temp2 * betao * (13 - 78 * theta2 + 137 * theta4);
    const argpdot = -0.5 * temp1 * con42 + 0.0625 * temp2 * (7 - 114 * theta2 + 395 * theta4) + temp3 * (3 - 36 * theta2 + 49 * theta4);
    const nodedot = -temp1 * cosio + (0.5 * temp2 * (4 - 19 * theta2) + 2 * temp3 * (3 - 7 * theta2)) * cosio;

    return { no, ao, ecco, inclo, nodeo, argpo, mo, bstar, c1, c4, mdot, argpdot, nodedot };
  }

  // t: minutos desde la época del TLE. Devuelve posición y velocidad TEME (prácticamente inercial), km y km/s.
  function propagar(satrec, t) {
    const { ao, ecco, inclo, nodeo, argpo, mo, c1, c4, bstar } = satrec;
    const nodem = nodeo + satrec.nodedot * t;
    const argpm = argpo + satrec.argpdot * t;
    const tempa = 1 - c1 * t, tempe = bstar * c4 * t;
    const am = ao * tempa * tempa;
    const em = Math.min(Math.max(ecco - tempe, 1e-6), 0.999999);
    const nm = XKE / Math.pow(am, 1.5);

    const mm0 = mo + satrec.mdot * t;
    const mm = ((mm0 % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    let E = mm;
    for (let i = 0; i < 12; i++) E -= (E - em * Math.sin(E) - mm) / (1 - em * Math.cos(E));
    const cosE = Math.cos(E), sinE = Math.sin(E), unomenoscos = 1 - em * cosE;
    const xPf = am * (cosE - em), yPf = am * Math.sqrt(1 - em * em) * sinE;
    const Edot = nm / unomenoscos;
    const xdotPf = -am * sinE * Edot, ydotPf = am * Math.sqrt(1 - em * em) * cosE * Edot;

    const cosO = Math.cos(nodem), sinO = Math.sin(nodem), cosw = Math.cos(argpm), sinw = Math.sin(argpm);
    const cosi = Math.cos(inclo), sini = Math.sin(inclo);
    const p11 = cosO * cosw - sinO * sinw * cosi, p12 = -(cosO * sinw + sinO * cosw * cosi);
    const p21 = sinO * cosw + cosO * sinw * cosi, p22 = -(sinO * sinw - cosO * cosw * cosi);
    const p31 = sinw * sini, p32 = cosw * sini;

    const pos = [(xPf * p11 + yPf * p12) * RE_KM, (xPf * p21 + yPf * p22) * RE_KM, (xPf * p31 + yPf * p32) * RE_KM];
    const vf = RE_KM / 60;
    const vel = [(xdotPf * p11 + ydotPf * p12) * vf, (xdotPf * p21 + ydotPf * p22) * vf, (xdotPf * p31 + ydotPf * p32) * vf];
    return { pos, vel, r: am * unomenoscos * RE_KM };
  }

  // ---- tiempo y marcos de referencia ----
  function jday(fecha) {
    const Y = fecha.getUTCFullYear(), M = fecha.getUTCMonth() + 1, D = fecha.getUTCDate();
    const H = fecha.getUTCHours(), Mi = fecha.getUTCMinutes(), S = fecha.getUTCSeconds() + fecha.getUTCMilliseconds() / 1000;
    return 367 * Y - Math.floor((7 * (Y + Math.floor((M + 9) / 12))) / 4) + Math.floor((275 * M) / 9) + D + 1721013.5 + (((S / 60 + Mi) / 60) + H) / 24;
  }
  function gmst(jd) {
    const t = (jd - 2451545) / 36525;
    let seg = 67310.54841 + (876600 * 3600 + 8640184.812866) * t + 0.093104 * t * t - 6.2e-6 * t * t * t;
    seg = ((seg % 86400) + 86400) % 86400;
    return seg * (Math.PI / 43200);
  }
  // TEME (casi inercial) -> ECEF (fijo con la Tierra); sin corrección de polo: de sobra para apuntar una antena.
  function temeAEcef(pos, vel, theta) {
    const c = Math.cos(theta), s = Math.sin(theta);
    const vrelx = vel[0] + OMEGA_TIERRA * pos[1], vrely = vel[1] - OMEGA_TIERRA * pos[0];
    return {
      pos: [c * pos[0] + s * pos[1], -s * pos[0] + c * pos[1], pos[2]],
      vel: [c * vrelx + s * vrely, -s * vrelx + c * vrely, vel[2]],
    };
  }
  function geodesicaAEcef(latRad, lonRad, altKm) {
    const a = 6378.137, f = 1 / 298.257223563, e2 = f * (2 - f);  // WGS-84: alcanza para ubicar al observador
    const sinLat = Math.sin(latRad), cosLat = Math.cos(latRad);
    const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
    return [(N + altKm) * cosLat * Math.cos(lonRad), (N + altKm) * cosLat * Math.sin(lonRad), (N * (1 - e2) + altKm) * sinLat];
  }
  function topocentrico(satPosEcef, satVelEcef, obsLatDeg, obsLonDeg, obsAltKm) {
    const latR = (obsLatDeg * Math.PI) / 180, lonR = (obsLonDeg * Math.PI) / 180;
    const obs = geodesicaAEcef(latR, lonR, obsAltKm);
    const rx = satPosEcef[0] - obs[0], ry = satPosEcef[1] - obs[1], rz = satPosEcef[2] - obs[2];
    const rango = Math.sqrt(rx * rx + ry * ry + rz * rz);
    const sinLat = Math.sin(latR), cosLat = Math.cos(latR), sinLon = Math.sin(lonR), cosLon = Math.cos(lonR);
    const este = -sinLon * rx + cosLon * ry;
    const norte = -sinLat * cosLon * rx - sinLat * sinLon * ry + cosLat * rz;
    const arriba = cosLat * cosLon * rx + cosLat * sinLon * ry + sinLat * rz;
    const elevacion = (Math.asin(arriba / rango) * 180) / Math.PI;
    let azimut = (Math.atan2(este, norte) * 180) / Math.PI;
    if (azimut < 0) azimut += 360;
    const rangoTasa = (rx * satVelEcef[0] + ry * satVelEcef[1] + rz * satVelEcef[2]) / rango;  // km/s, alejándose positivo
    return { azimut, elevacion, rango, rangoTasa };
  }

  function puntoTopocentrico(satrec, epoca, tMin, obsLat, obsLon, obsAlt) {
    const fecha = new Date(epoca.getTime() + tMin * 60000);
    const { pos, vel } = propagar(satrec, tMin);
    const { pos: pe, vel: ve } = temeAEcef(pos, vel, gmst(jday(fecha)));
    return topocentrico(pe, ve, obsLat, obsLon, obsAlt);
  }

  // ---- pasadas: barre el tiempo buscando cuándo la elevación supera el mínimo, y arma 9 muestras parejas
  //      por pasada (lo que necesita el handy para interpolar, como RP_R lo necesita ordenado por frecuencia) ----
  function armarPasada(satrec, epoca, tIni, tFin, maxEl, obsLat, obsLon, obsAlt, indiceSat) {
    const az = [], el = [], rr = [];
    for (let k = 0; k <= 8; k++) {
      const t = tIni + ((tFin - tIni) * k) / 8;
      const p = puntoTopocentrico(satrec, epoca, t, obsLat, obsLon, obsAlt);
      az.push(Math.max(0, Math.min(179, Math.round(p.azimut / 2))));
      el.push(Math.max(0, Math.min(90, Math.round(p.elevacion))));
      rr.push(Math.max(-127, Math.min(127, Math.round((p.rangoTasa * 1000) / 60))));  // km/s -> m/s -> unidades de 60 m/s
    }
    return {
      t: Math.floor((epoca.getTime() + tIni * 60000) / 1000),
      dur: Math.max(0, Math.min(65535, Math.round((tFin - tIni) * 60))),
      sat: indiceSat, maxel: Math.max(0, Math.min(90, Math.round(maxEl))), az, el, rr,
    };
  }

  function pasadas(elementosTle, obsLatDeg, obsLonDeg, obsAltKm, diasAdelante, elevMinimaDeg, indiceSat, pasoMin = 0.5) {
    const satrec = satrecInit(elementosTle);
    const epoca = elementosTle.epoca;
    const ahora = new Date();
    const tDesde = Math.max(0, (ahora.getTime() - epoca.getTime()) / 60000);
    const tHasta = tDesde + diasAdelante * 1440;
    const pasos = [];
    let dentro = false, inicio = null, maxEl = -90;
    for (let t = tDesde; t <= tHasta; t += pasoMin) {
      const p = puntoTopocentrico(satrec, epoca, t, obsLatDeg, obsLonDeg, obsAltKm);
      if (p.elevacion >= elevMinimaDeg) {
        if (!dentro) { dentro = true; inicio = t; maxEl = p.elevacion; } else if (p.elevacion > maxEl) maxEl = p.elevacion;
      } else if (dentro) {
        dentro = false;
        pasos.push(armarPasada(satrec, epoca, inicio, t, maxEl, obsLatDeg, obsLonDeg, obsAltKm, indiceSat));
      }
    }
    return pasos;
  }

  // elegidos: hasta 16 [{nombre, bajada (MHz), subida (MHz, 0 si no tiene), tono (Hz, 0 sin tono), l1, l2}]
  function calcularTodas(elegidos, obsLatDeg, obsLonDeg, obsAltKm, diasAdelante, elevMinimaDeg) {
    if (!elegidos.length) throw new Error('Elegí al menos un satélite del catálogo.');
    if (elegidos.length > UV32.SAX_SAT_MAX) throw new Error('Hasta ' + UV32.SAX_SAT_MAX + ' satélites a la vez (lo que entra en el bloque del handy).');
    if (!(obsLatDeg >= -90 && obsLatDeg <= 90) || !(obsLonDeg >= -180 && obsLonDeg <= 180)) throw new Error('Hace falta tu posición (latitud y longitud) para calcular las pasadas.');

    const sinTono = [];
    const satelites = elegidos.map((e) => {
      let tono = 0;
      if (e.tono) {
        const j = UV32.TONOS_CTCSS.findIndex((t) => Math.abs(t - e.tono) < 0.15);
        if (j >= 0) tono = j + 1; else sinTono.push(e.nombre);
      }
      return { nombre: e.nombre.slice(0, 8).toUpperCase(), bajada: Math.round(e.bajada * 1e5), subida: Math.round((e.subida || 0) * 1e5), tono };
    });
    let pases = [];
    const sinPasadas = [];
    elegidos.forEach((e, i) => {
      const elem = elementosDeTle(e.l1, e.l2);
      const propias = pasadas(elem, obsLatDeg, obsLonDeg, obsAltKm, diasAdelante, elevMinimaDeg, i);
      if (!propias.length) sinPasadas.push(e.nombre);
      pases = pases.concat(propias);
    });
    pases.sort((a, b) => a.t - b.t);
    const recortadas = pases.length > UV32.SAX_PASADA_MAX;
    if (recortadas) pases = pases.slice(0, UV32.SAX_PASADA_MAX);
    return { satelites, pases, sinPasadas, recortadas, sinTono };
  }

  const SATUV32 = {
    leerTle, elementosDeTle, satrecInit, propagar, jday, gmst, temeAEcef, topocentrico, pasadas, calcularTodas, parseExp,
  };
  if (typeof module !== 'undefined') module.exports = SATUV32; else raiz.SATUV32 = SATUV32;
})(this);
