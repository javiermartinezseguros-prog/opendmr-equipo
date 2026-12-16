#!/bin/bash
# Saca el icono viejo "Menu del handy" y pone el nuevo "Handy DM-32UV"
E="$(xdg-user-dir DESKTOP)"
rm -f "$E/menu-del-handy.desktop"
F="$E/handy-dm32uv.desktop"
cat > "$F" <<FIN
[Desktop Entry]
Type=Application
Name=Handy DM-32UV
Comment=MiHandy, respaldos y actualizar firmware
Exec=qterminal -e bash /media/sf_compartida/herramientas/menu.sh
Icon=system-software-update
Terminal=false
FIN
chmod +x "$F"
gio set "$F" metadata::trusted true 2>/dev/null
echo "Listo: icono \"Handy DM-32UV\" en el escritorio. El viejo se sacó."
