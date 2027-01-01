/* P25: clave ADP, ID de unidad propio, WACN y la lista de solo-recepción. Bloques de datos propios (AJ.buscar/
   AJ.bloque), con el mismo formato que escribe y lee el firmware: services/p25_adp.c, p25_unit_id.c, p25_wacn.c
   y p25_rxonly.c. */
(function (raiz) {
  'use strict';
  const AJ = typeof module !== 'undefined' ? require('./ajustes.js') : raiz.AJ;
  const u32 = (m, a) => (m[a] | (m[a + 1] << 8) | (m[a + 2] << 16) | (m[a + 3] << 24)) >>> 0;
  const p32 = (m, a, v) => { for (let i = 0; i < 4; i++) m[a + i] = (v >>> (8 * i)) & 255; };

  // ---- clave ADP (P25_ALGID_ADP, p25_adp.c): versión 1, ID de clave (16 bits) y clave de 5 bytes ----
  const ADP_TIPO = 0x44540081, ADP_LARGO = 8;
  function claveAdp(cp) {
    const b = AJ.buscar(cp, ADP_TIPO);
    if (b.datos === undefined || b.largo !== ADP_LARGO || cp.m[b.datos] !== 1) return null;
    const a = b.datos, keyId = cp.m[a + 1] | (cp.m[a + 2] << 8);
    const clave = [...cp.m.subarray(a + 3, a + 8)].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
    return { keyId, clave };
  }
  function ponerClaveAdp(cp, keyId, claveHex) {
    if (String(keyId).trim() === '') { // vacío: borra la clave guardada
      const b = AJ.buscar(cp, ADP_TIPO);
      if (b.datos !== undefined) cp.m.fill(0xFF, b.datos, b.datos + b.largo);
      return;
    }
    const id = Number(keyId);
    if (!Number.isInteger(id) || id < 0 || id > 0xFFFF) throw new Error('El ID de la clave va de 0 a 65535.');
    const hex = String(claveHex).trim().toUpperCase();
    if (!/^[0-9A-F]{10}$/.test(hex)) throw new Error('La clave son 5 bytes en hexadecimal (10 letras/números), por ejemplo A1B2C3D4E5.');
    const a = AJ.bloque(cp, ADP_TIPO, ADP_LARGO);
    cp.m[a] = 1; cp.m[a + 1] = id & 255; cp.m[a + 2] = id >> 8;
    for (let i = 0; i < 5; i++) cp.m[a + 3 + i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }

  // ---- ID de unidad P25 propio (p25_unit_id.c): versión 1, 3 bytes (24 bits); 0 = usa el ID DMR ----
  const UNITID_TIPO = 0x44540082, UNITID_LARGO = 4, UNITID_MAX = 0xFFFFFE;
  function p25UnitId(cp) {
    const b = AJ.buscar(cp, UNITID_TIPO);
    if (b.datos === undefined || b.largo !== UNITID_LARGO || cp.m[b.datos] !== 1) return 0;
    const a = b.datos;
    return cp.m[a + 1] | (cp.m[a + 2] << 8) | (cp.m[a + 3] << 16);
  }
  function ponerP25UnitId(cp, v) {
    const vacio = String(v).trim() === '', n = vacio ? 0 : Number(v);
    if (!vacio && (!Number.isInteger(n) || n < 0 || n > UNITID_MAX)) throw new Error('El ID de unidad P25 va de 1 a 16777214 (0 o vacío: usa el ID DMR).');
    if (n === 0) {
      const b = AJ.buscar(cp, UNITID_TIPO);
      if (b.datos !== undefined) cp.m.fill(0xFF, b.datos, b.datos + b.largo);
      return;
    }
    const a = AJ.bloque(cp, UNITID_TIPO, UNITID_LARGO);
    cp.m[a] = 1; cp.m[a + 1] = n & 255; cp.m[a + 2] = (n >> 8) & 255; cp.m[a + 3] = (n >> 16) & 255;
  }

  // ---- WACN propio (p25_wacn.c): versión 1, 3 bytes (20 bits); dato de identidad, nunca lo usa el receptor ----
  const WACN_TIPO = 0x44540084, WACN_LARGO = 4, WACN_MAX = 0xFFFFE;
  function p25Wacn(cp) {
    const b = AJ.buscar(cp, WACN_TIPO);
    if (b.datos === undefined || b.largo !== WACN_LARGO || cp.m[b.datos] !== 1) return 0;
    const a = b.datos;
    return cp.m[a + 1] | (cp.m[a + 2] << 8) | (cp.m[a + 3] << 16);
  }
  function ponerP25Wacn(cp, v) {
    const vacio = String(v).trim() === '', n = vacio ? 0 : Number(v);
    if (!vacio && (!Number.isInteger(n) || n < 1 || n > WACN_MAX)) throw new Error('El WACN va de 1 a 1048574 (vacío: sin WACN).');
    if (n === 0) {
      const b = AJ.buscar(cp, WACN_TIPO);
      if (b.datos !== undefined) cp.m.fill(0xFF, b.datos, b.datos + b.largo);
      return;
    }
    const a = AJ.bloque(cp, WACN_TIPO, WACN_LARGO);
    cp.m[a] = 1; cp.m[a + 1] = n & 255; cp.m[a + 2] = (n >> 8) & 255; cp.m[a + 3] = (n >> 16) & 255;
  }

  // ---- lista de solo-recepción P25 (p25_rxonly.c): cantidad (u32) + hasta 8 registros empaquetados en un u32,
  // el bit más alto marca "ID de unidad" en vez de "talk group" (el mismo pack() del firmware) ----
  const RXONLY_TIPO = 0x44540083, RXONLY_MAX = 8, RXONLY_LARGO = 4 + 4 * RXONLY_MAX, FLAG_UNIT = 0x80000000;
  function p25SoloRx(cp) {
    const b = AJ.buscar(cp, RXONLY_TIPO);
    if (b.datos === undefined || b.largo !== RXONLY_LARGO) return [];
    const n = Math.min(u32(cp.m, b.datos), RXONLY_MAX);
    return Array.from({ length: n }, (_, i) => {
      const e = u32(cp.m, b.datos + 4 + 4 * i);
      return { esId: !!(e & FLAG_UNIT), valor: e & ~FLAG_UNIT };
    });
  }
  function guardarSoloRx(cp, lista) {
    const a = AJ.bloque(cp, RXONLY_TIPO, RXONLY_LARGO);
    cp.m.fill(0, a, a + RXONLY_LARGO);
    p32(cp.m, a, lista.length);
    lista.forEach((e, i) => p32(cp.m, a + 4 + 4 * i, (e.valor & ~FLAG_UNIT) | (e.esId ? FLAG_UNIT : 0)));
  }
  function agregarSoloRx(cp, esId, valor) {
    const n = Number(valor), l = p25SoloRx(cp);
    if (!Number.isInteger(n) || n <= 0 || n > 0xFFFFFF) throw new Error('Escribí un número de 1 en adelante.');
    if (l.some((e) => e.esId === !!esId && e.valor === n)) return; // ya está
    if (l.length >= RXONLY_MAX) throw new Error(`Entran hasta ${RXONLY_MAX} (lo que deja la RAM de la radio).`);
    guardarSoloRx(cp, l.concat([{ esId: !!esId, valor: n }]));
  }
  const quitarSoloRx = (cp, i) => guardarSoloRx(cp, p25SoloRx(cp).filter((_, k) => k !== i));

  const P25 = {
    claveAdp, ponerClaveAdp, UNITID_MAX, p25UnitId, ponerP25UnitId, WACN_MAX, p25Wacn, ponerP25Wacn,
    RXONLY_MAX, p25SoloRx, agregarSoloRx, quitarSoloRx,
  };
  if (typeof module !== 'undefined') module.exports = P25; else raiz.P25 = P25;
})(this);
