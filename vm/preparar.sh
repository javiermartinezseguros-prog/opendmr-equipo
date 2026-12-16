#!/bin/bash
# Deja un Lubuntu / Ubuntu recien instalado listo para programar el DM-32UV. Se corre UNA vez:
#   bash /media/sf_compartida/herramientas/preparar.sh
# (antes hay que tener las Guest Additions y ver la carpeta compartida: ver el instructivo)
set -e
A="$(cd "$(dirname "$0")" && pwd)"

echo ">>> Programas (pide tu clave)"
sudo apt-get update
sudo apt-get install -y python3-serial python3-pil zenity wget nodejs

if ! command -v google-chrome >/dev/null; then
    echo ">>> Google Chrome (el CPS necesita Web Serial)"
    T="$(mktemp -d)"
    wget -O "$T/chrome.deb" https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
    sudo apt-get install -y "$T/chrome.deb"
    rm -rf "$T"
fi

echo ">>> Permiso sobre el cable y la carpeta compartida"
sudo usermod -aG dialout,vboxsf "$USER"
# ModemManager toma los puertos serie por su cuenta y molesta al cable
sudo systemctl disable --now ModemManager 2>/dev/null || true

bash "$A/instalar-icono.sh"
echo
echo ">>> LISTO. Reinicia la maquina virtual para que tomen los permisos."
