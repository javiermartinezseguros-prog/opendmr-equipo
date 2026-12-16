#!/bin/bash
# Comprueba que Linux vea el cable; si no, le pide a Windows que lo traiga
. "$(dirname "$0")/comun.sh"
A="$(dirname "$0")"
if [ ! -e "$P" ]; then
    echo "No veo el cable en la máquina virtual."
    bash "$A/llevar-cable.sh"
fi
hay_cable || exit 1
ls -l "$P"
if fuser -s "$P" 2>/dev/null; then
    echo "OK el cable está, pero lo está usando un programa (seguramente MiHandy)."
else
    echo "OK el cable está y libre."
fi
