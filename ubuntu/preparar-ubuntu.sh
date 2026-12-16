#!/bin/bash
# Deja esta computadora (Ubuntu) lista para programar el DM-32UV. Se corre UNA vez:   bash preparar-ubuntu.sh
# Hace: instala los programas que usan los scripts, te da permiso sobre el cable, evita que ModemManager lo
# toque y pone el icono. Pide tu clave (sudo). No toca el handy.
set -e
RAIZ="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"

echo ">>> Programas (pide tu clave)"
sudo apt-get update
sudo apt-get install -y python3 python3-serial python3-pil zenity psmisc usbutils wget nodejs

if ! command -v google-chrome >/dev/null 2>&1 && ! command -v google-chrome-stable >/dev/null 2>&1; then
    echo
    echo ">>> Falta Google Chrome. El CPS necesita Web Serial y el Chromium de Ubuntu (snap) no lo deja usar bien."
    read -r -p "    ¿Descargar e instalar Google Chrome desde dl.google.com? (s/n) " r
    if [ "$r" = "s" ]; then
        T="$(mktemp -d)"
        wget -O "$T/chrome.deb" https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
        sudo apt-get install -y "$T/chrome.deb"
        rm -rf "$T"
    else
        echo "    Sin Chrome no podés abrir el CPS (las demás opciones del menú sí andan)."
    fi
fi

echo
echo ">>> Permiso sobre el cable (grupo dialout)"
sudo usermod -aG dialout "$USER"

echo ">>> ModemManager: que ignore el cable del handy (no se desactiva el servicio)"
sudo tee /etc/udev/rules.d/99-dm32uv.rules >/dev/null <<'FIN'
# Cable del DM-32UV (Prolific PL2303 067b:2303): ModemManager no lo toca
ATTRS{idVendor}=="067b", ATTRS{idProduct}=="2303", ENV{ID_MM_DEVICE_IGNORE}="1"
FIN
sudo udevadm control --reload-rules

bash "$RAIZ/compartida/herramientas/instalar-icono.sh"

if dpkg -s brltty >/dev/null 2>&1; then
    echo
    echo "AVISO: está instalado brltty (lector de braille). En Ubuntu suele quedarse con los cables USB-serie."
    echo "Si después el menú no ve el cable:  sudo apt remove brltty  (y desenchufar/enchufar el cable)."
fi
echo
echo ">>> LISTO. Cerrá sesión y volvé a entrar (o reiniciá) para que tome el permiso del cable."
echo "    Después:  bash \"$RAIZ/handy.sh\"   o el icono \"Handy DM-32UV\"."
