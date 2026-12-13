#!/bin/bash
# SOLO si la radio no arranca: graba una version por el cargador interno
. "$(dirname "$0")/comun.sh"
. "$(dirname "$0")/grabar.sh"
echo "===== RECUPERAR UN HANDY QUE NO ARRANCA ====="
echo
if [ -n "$1" ]; then ELEGIDA="$1"; else
    elegir_de_lista "¿Con qué versión? (si la última falló, elegí una anterior)" $(versiones) || salir "No elegiste ninguna."
fi
[ -f "$H/$ELEGIDA/opendmr.bin" ] || salir "No encuentro el firmware de $ELEGIDA."
soltar_cable; hay_cable || salir "Conectá el cable y probá de nuevo."
revisar_handy "$H/$ELEGIDA/opendmr.bin" ""
case $? in
    0) ;;
    4)  # memorias correctas pero sin marca: es lo esperable si la grabacion quedo a la mitad
        echo
        echo "Puede ser que la grabación haya quedado a la mitad. Seguí SOLO si este equipo es un DM-32 / DM-32UV."
        read -r -p "Escribí ES UN DM32 para seguir: " r
        [ "$r" = "ES UN DM32" ] || salir "Cancelado." ;;
    3) salir "No se pudo leer el handy. Probá de nuevo: ficha a fondo y prenderlo cuando lo pide." ;;
    *) salir "El equipo no es compatible." ;;
esac
grabar "$H/$ELEGIDA" || exit 1
terminado "$ELEGIDA"
