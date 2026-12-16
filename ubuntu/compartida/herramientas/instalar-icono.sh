#!/bin/bash
# Pone el icono "Handy DM-32UV" en el menu de aplicaciones y en el escritorio (abre el menu en una terminal)
A="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
RAIZ="$(dirname "$(dirname "$A")")"
CONTENIDO="[Desktop Entry]
Type=Application
Name=Handy DM-32UV
Comment=MiHandy, respaldos y actualizar firmware
Exec=/bin/bash \"$RAIZ/handy.sh\"
Icon=system-software-update
Terminal=true
Categories=Utility;HamRadio;"
poner() {
    mkdir -p "$1" && printf '%s\n' "$CONTENIDO" > "$1/handy-dm32uv.desktop" && chmod +x "$1/handy-dm32uv.desktop"
    gio set "$1/handy-dm32uv.desktop" metadata::trusted true 2>/dev/null
}
poner "$HOME/.local/share/applications"
E="$(xdg-user-dir DESKTOP 2>/dev/null)"
[ -d "$E" ] && poner "$E"
echo "Listo: icono \"Handy DM-32UV\" en el menú de aplicaciones y en el escritorio."
echo "Si el escritorio pide confianza: clic derecho sobre el icono > Permitir lanzar."
