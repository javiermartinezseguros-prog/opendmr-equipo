#!/bin/bash
# Abre el menu del handy DM-32UV en esta computadora (Ubuntu).   Uso:  bash handy.sh
RAIZ="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
export HANDY_DIR="$RAIZ/compartida"

falta=0
python3 -I -c "import serial, PIL" 2>/dev/null || { echo "Falta python3-serial / python3-pil."; falta=1; }
command -v fuser >/dev/null 2>&1 || { echo "Falta psmisc (fuser)."; falta=1; }
if [ "$falta" = 1 ]; then
    echo "Esta computadora no está preparada. Corré UNA vez:   bash \"$RAIZ/preparar-ubuntu.sh\""
    exit 1
fi
id -nG | tr ' ' '\n' | grep -qx dialout || echo "AVISO: tu usuario no está en el grupo dialout (sin permiso sobre el cable). Corré preparar-ubuntu.sh y volvé a iniciar sesión."

exec bash "$HANDY_DIR/herramientas/menu.sh"
