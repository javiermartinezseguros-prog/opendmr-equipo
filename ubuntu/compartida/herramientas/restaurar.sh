#!/bin/bash
# Devolver al handy una copia de seguridad SUYA: el programa (firmware) y, si hace falta, los datos y la calibracion
. "$(dirname "$0")/comun.sh"
echo "===== RESTAURAR UNA COPIA DE SEGURIDAD ====="
echo "Usá solo copias hechas a ESTE MISMO handy: la calibración es única de cada uno."
echo
copias() {
    local d
    for d in $(ls -dt "$H"/respaldo-radio/*/ 2>/dev/null); do
        d="${d%/}"
        ls "$d"/program*.bin >/dev/null 2>&1 && basename "$d"
    done
}
elegir_de_lista "Copias guardadas (la más nueva primero):" $(copias) || salir "No elegiste ninguna."
D="$H/respaldo-radio/$ELEGIDA"
PROG="$(ls "$D"/program*.bin | head -1)"
DATOS="$(ls "$D"/data*.bin 2>/dev/null | head -1)"
[ "$(stat -c %s "$PROG")" = "1048576" ] || salir "La copia del programa está incompleta."
python3 -I "$H/herramientas/verificar.py" --programa "$PROG" || salir "Esa copia no parece de un DM-32."

soltar_cable; hay_cable || salir "Conectá el cable y probá de nuevo."
revisar_handy "" ""
case $? in
    0|4) ;;
    3) salir "No se pudo leer el handy." ;;
    *) salir "El equipo no es compatible." ;;
esac

L="$B"; [ -f "$L/tools/backup/dm32_dump.py" ] || L="$H/$(versiones | head -1)"
confirmar "Vas a restaurar el FIRMWARE de la copia $ELEGIDA." || exit 0
apagar_radio
python3 -I "$L/tools/backup/dm32_dump.py" "$P" program "$PROG" --write || salir "No se completó. Repetí la opción."
echo ">>> Firmware restaurado."

if [ -n "$DATOS" ] && [ "$(stat -c %s "$DATOS")" = "16777216" ]; then
    echo
    echo "Esa copia trae también los DATOS (canales, ajustes y calibración)."
    echo "Restaurarlos pisa los canales actuales. Solo si hace falta, y solo si es de este handy."
    if confirmar "¿Restaurar también los datos?"; then
        apagar_radio
        python3 -I "$L/tools/backup/dm32_dump.py" "$P" data "$DATOS" --write || salir "No se completó. Repetí la opción."
        echo ">>> Datos restaurados."
    fi
fi
echo; echo ">>> LISTO. Apagá y prendé la radio."
