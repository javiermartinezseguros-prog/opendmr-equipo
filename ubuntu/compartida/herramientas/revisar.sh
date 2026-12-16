#!/bin/bash
# Solo lee: que handy es, que firmware tiene y si se le puede instalar el nuestro
. "$(dirname "$0")/comun.sh"
soltar_cable; hay_cable || exit 1
revisar_handy "$B/opendmr.bin" ""
case $? in
    0) echo; echo "Apagá y prendé la radio: vuelve a arrancar como antes." ;;
    3) exit 1 ;;
    *) echo; echo "No instales nada en este equipo. Apagá y prendé la radio." ; exit 1 ;;
esac
