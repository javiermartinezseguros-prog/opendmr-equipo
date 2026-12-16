#!/bin/bash
# Comprueba que Linux vea el cable y explica que hacer si no
. "$(dirname "$0")/comun.sh"
if [ ! -e "$P" ]; then
    echo "No veo el cable ($P)."
    echo
    if command -v lsusb >/dev/null 2>&1 && lsusb | grep -qi '067b:2303'; then
        echo "El cable USB SÍ está conectado, pero Linux no creó el puerto. Causas típicas:"
        echo "  - brltty (lector de braille) se lo quedó:  sudo apt remove brltty"
        echo "    y después desenchufá el cable 10 segundos y volvé a enchufarlo."
        echo "  - ModemManager lo está usando:  corré preparar-ubuntu.sh (una vez) o"
        echo "    sudo systemctl disable --now ModemManager"
    else
        echo "Ni siquiera aparece en USB (lsusb no ve 067b:2303). Probá:"
        echo "  - otro puerto USB, sin alargues ni hubs;"
        echo "  - desenchufarlo 10 segundos y volver a enchufarlo."
    fi
    exit 1
fi
ls -l "$P"
if [ ! -r "$P" ] || [ ! -w "$P" ]; then
    echo ">>> Falta permiso sobre $P: corré preparar-ubuntu.sh (una vez) y después cerrá sesión y volvé a entrar."
    exit 1
fi
if fuser -s "$P" 2>/dev/null; then
    echo "OK el cable está, pero lo está usando un programa (seguramente MiHandy)."
else
    echo "OK el cable está y libre."
fi
