/* Convierte 240 x 320 píxeles RGBA a la imagen de inicio de la radio (16 colores, con difuminado). */
(function (raiz) {
  'use strict';
  function paleta(rgba) {  // corte por la mediana
    let cajas = [[]];
    for (let i = 0; i < rgba.length; i += 4) cajas[0].push([rgba[i], rgba[i + 1], rgba[i + 2]]);
    const amplitud = (c) => [0, 1, 2].map((k) => { let a = 255, b = 0; for (const p of c) { if (p[k] < a) a = p[k]; if (p[k] > b) b = p[k]; } return [b - a, k]; }).sort((x, y) => y[0] - x[0])[0];
    while (cajas.length < 16) {
      const medidas = cajas.map((c, i) => [amplitud(c)[0] * Math.sqrt(c.length), i]).sort((x, y) => y[0] - x[0]);
      if (!medidas[0][0]) break;
      const i = medidas[0][1], c = cajas[i], k = amplitud(c)[1];
      c.sort((x, y) => x[k] - y[k]);
      let corte = c.length >> 1;
      while (corte < c.length - 1 && c[corte][k] === c[corte - 1][k]) corte++;
      cajas.splice(i, 1, c.slice(0, corte), c.slice(corte));
    }
    const col = cajas.map((c) => [0, 1, 2].map((k) => Math.round(c.reduce((s, p) => s + p[k], 0) / c.length)));
    while (col.length < 16) col.push([0, 0, 0]);
    return col;
  }
  function convertir(rgba, difuminar = true, an = 240, al = 320) {
    const col = paleta(rgba), datos = new Uint8Array(32 + (an * al) / 2);
    col.forEach(([r, g, b], i) => {
      const v = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
      datos[2 * i] = v >> 8; datos[2 * i + 1] = v & 255;
    });
    const p = Float32Array.from(rgba);
    for (let y = 0; y < al; y++) {
      for (let x = 0; x < an; x++) {
        const i = (y * an + x) * 4;
        let mejor = 0, d = Infinity;
        for (let c = 0; c < 16; c++) {
          const e = (p[i] - col[c][0]) ** 2 + (p[i + 1] - col[c][1]) ** 2 + (p[i + 2] - col[c][2]) ** 2;
          if (e < d) { d = e; mejor = c; }
        }
        datos[32 + ((y * an + x) >> 1)] |= x & 1 ? mejor : mejor << 4;
        if (difuminar) {
          for (let k = 0; k < 3; k++) {
            const err = p[i + k] - col[mejor][k];
            if (x + 1 < an) p[i + 4 + k] += (err * 7) / 16;
            if (y + 1 < al) {
              if (x > 0) p[i + (an - 1) * 4 + k] += (err * 3) / 16;
              p[i + an * 4 + k] += (err * 5) / 16;
              if (x + 1 < an) p[i + (an + 1) * 4 + k] += err / 16;
            }
          }
        }
      }
    }
    return datos;
  }
  function aRgba(datos, an = 240, al = 320) {
    const col = Array.from({ length: 16 }, (_, i) => { const v = (datos[2 * i] << 8) | datos[2 * i + 1]; return [((v >> 11) * 255) / 31, (((v >> 5) & 63) * 255) / 63, ((v & 31) * 255) / 31]; });
    const r = new Uint8ClampedArray(an * al * 4);
    for (let n = 0; n < an * al; n++) {
      const c = col[n & 1 ? datos[32 + (n >> 1)] & 15 : datos[32 + (n >> 1)] >> 4];
      r.set([c[0], c[1], c[2], 255], n * 4);
    }
    return r;
  }
  const Imagen = { convertir, aRgba };
  if (typeof module !== 'undefined') module.exports = Imagen; else raiz.Imagen = Imagen;
})(this);
