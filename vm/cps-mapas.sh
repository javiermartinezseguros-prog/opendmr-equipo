#!/bin/bash
# Arma el CPS con la pestaña Mapas: baja el CPS oficial de OpenDMR 0.12.8 y le suma el agregado.
#   bash cps-mapas.sh <carpeta de la versión>
A="$(cd "$(dirname "$0")" && pwd)"
DEST="${1:?Falta la carpeta de la version}/opendmr-cps.html"
URL=https://github.com/va3bpf/OpenDMR/releases/download/v0.12.8/opendmr-cps.html
SUMA=ab010c0106b566b685064dc17e39e339fef5fa49bd0fc83550c1289850fd6269

for M in "$A" "$A/../mapas-cps" "$A/../../../mapas-cps"; do [ -f "$M/armar.js" ] && break; done
[ -f "$M/armar.js" ] || { echo "Falta armar.js (agregado de Mapas)."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Falta Node.js:  sudo apt-get install -y nodejs"; exit 1; }
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
echo "Bajando el CPS oficial de OpenDMR..."
wget -q -O "$T/cps.html" "$URL" || { echo "No pude bajarlo. Revisá la conexión a internet."; exit 1; }
echo "$SUMA  $T/cps.html" | sha256sum -c --quiet || { echo "El archivo bajado no es el esperado: no se usa."; exit 1; }
node "$M/armar.js" "$T/cps.html" "$T/mapas.html" >/dev/null && cp "$T/mapas.html" "$DEST" || { echo "No pude agregar Mapas."; exit 1; }
echo "Listo: CPS con Mapas."
