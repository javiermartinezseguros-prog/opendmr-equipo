#!/bin/bash
# Copia a Windows el ultimo archivo que guardaste desde MiHandy
. "$(dirname "$0")/comun.sh"
D="$(xdg-user-dir DOWNLOAD)"
F="$(ls -t "$D"/*.opendmr 2>/dev/null | head -1)"
[ -n "$F" ] || { echo "No hay ningún .opendmr en $D. Primero, en MiHandy: Guardar archivo."; exit 1; }
DEST="$H/respaldo-radio/$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DEST" && cp -v "$F" "$DEST/"
cp -v "$D"/*.bin "$DEST/" 2>/dev/null
echo
echo "Listo. En Windows, carpeta compartida de la VM: respaldo-radio, subcarpeta $(basename "$DEST")"
