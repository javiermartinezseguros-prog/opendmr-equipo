#!/bin/bash
# Copia completa del DM-32UV: programa y datos (con la calibracion). SOLO LEE.
. "$(dirname "$0")/comun.sh"
soltar_cable; hay_cable || exit 1
D="$H/respaldo-radio/completa-$(date +%Y-%m-%d_%H%M)"
mkdir -p "$D"
echo "Copia completa en $D (solo lee, unos 15 minutos). Batería cargada."
leer() {   # $1 = program | data   $2 = archivo
    while true; do
        echo
        read -r -p ">>> APAGÁ la radio y apretá Enter. Cuando lo pida, prendela SIN tocar teclas "
        python3 -I "$B/tools/backup/dm32_dump.py" "$P" "$1" "$D/$2" && return 0
        read -r -p "*** Falló. ¿Probar de nuevo? (s/n) " r
        [ "$r" = "s" ] || exit 1
    done
}
leer program program-1.bin
leer data data-1.bin
echo
sha256sum "$D"/*.bin | tee "$D/sha256.txt"
echo ">>> COPIA TERMINADA. Apagá y prendé la radio."
