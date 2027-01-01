/* ENACOM publica "Estaciones repetidoras autorizadas" (radioaficionados) como un .xlsx en su propio
   sitio (no hay API): https://www.enacom.gob.ar/estaciones-repetidoras-autorizadas_p319 . Este módulo
   lee ESE .xlsx (un .zip con XML adentro) sin ninguna librería, y arma con la primera hoja una planilla
   con las mismas columnas que pone ENACOM ("Frecuencia de Salida [MHz]", "Señal Distintiva", "Latitud
   Sur"...), lista para uv32_repetidores.js (que ya entiende esos nombres y el formato grados-minutos-
   segundos de sus coordenadas). Solo se usa cuando el usuario toca "Bajar de ENACOM": el resto de
   MiHandy sigue sin tocar internet. Una segunda hoja que a veces trae el archivo, de repetidoras sueltas
   y sin encabezado propio, no se lee: son pocas filas y su orden de columnas no es confiable. */
(function (raiz) {
  'use strict';

  // Un .xlsx es un .zip: leemos su directorio central para encontrar sharedStrings.xml y la hoja 1,
  // sin exigir ninguna librería de zip.
  function extraerZip(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let fin = -1;
    const desde = Math.max(0, bytes.length - 22 - 65536);
    for (let i = bytes.length - 22; i >= desde; i--) { if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; } }
    if (fin < 0) throw new Error('No parece un archivo .xlsx válido (no tiene fin de zip).');
    const cdOffset = dv.getUint32(fin + 16, true), cdEntradas = dv.getUint16(fin + 10, true);
    const archivos = {};
    let p = cdOffset;
    for (let i = 0; i < cdEntradas; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('El .xlsx está dañado (directorio central).');
      const metodo = dv.getUint16(p + 10, true), comprimido = dv.getUint32(p + 20, true);
      const nombreLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), comentarioLen = dv.getUint16(p + 32, true);
      const offsetLocal = dv.getUint32(p + 42, true);
      const nombre = new TextDecoder('utf-8').decode(bytes.subarray(p + 46, p + 46 + nombreLen));
      archivos[nombre] = { metodo, comprimido, offsetLocal };
      p += 46 + nombreLen + extraLen + comentarioLen;
    }
    for (const nombre in archivos) {
      const e = archivos[nombre], lp = e.offsetLocal;
      if (dv.getUint32(lp, true) !== 0x04034b50) throw new Error('El .xlsx está dañado (encabezado de ' + nombre + ').');
      const nombreLenL = dv.getUint16(lp + 26, true), extraLenL = dv.getUint16(lp + 28, true);
      const inicio = lp + 30 + nombreLenL + extraLenL;
      e.datos = bytes.subarray(inicio, inicio + e.comprimido);
    }
    return archivos;
  }

  // deflate (método 8, lo normal en un .xlsx): zlib en Node, DecompressionStream nativo en el navegador.
  async function inflarRaw(datos) {
    if (typeof require === 'function') return new Uint8Array(require('zlib').inflateRawSync(Buffer.from(datos)));
    const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(flujo).arrayBuffer());
  }

  function desescaparXml(s) {
    return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&amp;/g, '&');
  }

  function analizarCompartidas(xml) {
    const result = [];
    const reSi = /<si>([\s\S]*?)<\/si>/g;
    let m;
    while ((m = reSi.exec(xml))) {
      let texto = '';
      const reT = /<t[^>]*>([\s\S]*?)<\/t>/g;
      let mt;
      while ((mt = reT.exec(m[1]))) texto += mt[1];
      result.push(desescaparXml(texto));
    }
    return result;
  }

  // una fila por <row>, un objeto {A: valor, B: valor...} por letra de columna (las celdas vacías no
  // aparecen en el XML, por eso se arma por letra y no por posición).
  function analizarHoja(xml, compartidas) {
    const filas = [];
    const reRow = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let m;
    while ((m = reRow.exec(xml))) {
      const fila = {};
      const reC = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let mc;
      while ((mc = reC.exec(m[1]))) {
        const attrs = mc[1], inner = mc[2] || '';
        const refM = /r="([A-Z]+)\d+"/.exec(attrs);
        if (!refM) continue;
        const tipoM = /\st="([a-z]+)"/.exec(attrs);
        const tipo = tipoM ? tipoM[1] : null;
        let valor;
        if (tipo === 'inlineStr') { const tM = /<t[^>]*>([\s\S]*?)<\/t>/.exec(inner); valor = tM ? desescaparXml(tM[1]) : ''; }
        else { const vM = /<v>([\s\S]*?)<\/v>/.exec(inner); valor = vM ? vM[1] : ''; if (tipo === 's' && valor !== '') valor = compartidas[Number(valor)] || ''; else if (valor) valor = desescaparXml(valor); }
        fila[refM[1]] = valor;
      }
      if (Object.keys(fila).length) filas.push(fila);
    }
    return filas;
  }

  // filas[0] es el encabezado (fila 1 de la hoja): arma un texto separado por tabs con ese mismo
  // encabezado, listo para REPUV32.leer().
  function armarTsv(filas) {
    if (!filas.length) throw new Error('La hoja de ENACOM está vacía.');
    // todas las columnas de todas las filas, no solo las del encabezado: una fila con un dato en una
    // columna de más (sin título) no se pierde, aunque esa columna quede sin nombre reconocible.
    const letras = [...new Set(filas.flatMap((f) => Object.keys(f)))].sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
    return filas.map((fila) => letras.map((l) => String(fila[l] || '').replace(/[\t\r\n]/g, ' ')).join('\t')).join('\n');
  }

  // bytes: el .xlsx tal cual, ya descargado. Devuelve el texto (tabs) listo para REPUV32.leer().
  async function leerXlsx(bytes) {
    const archivos = extraerZip(bytes);
    const texto = async (nombre) => {
      const e = archivos[nombre];
      if (!e) return '';
      const datos = e.metodo === 8 ? await inflarRaw(e.datos) : e.datos;
      return new TextDecoder('utf-8').decode(datos);
    };
    const compartidas = analizarCompartidas(await texto('xl/sharedStrings.xml'));
    const hoja1 = analizarHoja(await texto('xl/worksheets/sheet1.xml'), compartidas);
    return armarTsv(hoja1);
  }

  // distancia en línea recta entre dos puntos (grados decimales), para quedarse solo con lo cercano.
  function distanciaKm(lat1, lon1, lat2, lon2) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  const ENACOM = { leerXlsx, distanciaKm };
  if (typeof module !== 'undefined') module.exports = ENACOM; else raiz.ENACOM = ENACOM;
})(this);
