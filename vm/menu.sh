#!/bin/bash
# Menu del handy: en el orden en que se usa
A="$(dirname "$0")"
while true; do
    . "$A/comun.sh"
    clear
    echo "===== HANDY DM-32UV ===== (versión actual: $V)"
    echo
    echo " Antes de empezar"
    echo "   1) Comprobar el cable"
    echo "   2) Revisar el handy: ¿es compatible? (solo lee)"
    echo "   3) Copia de seguridad completa (solo lee)"
    echo " Instalar y usar"
    echo "   4) Instalar o actualizar el firmware"
    echo "   5) Programar el handy con MiHandy (canales, idioma, mapas)"
    echo "   6) Guardar en Windows lo hecho en MiHandy"
    echo " Si algo salió mal"
    echo "   7) Volver a una versión anterior"
    echo "   8) Restaurar una copia de seguridad"
    echo "   9) El handy no arranca: recuperar"
    echo " Terminar"
    echo "  10) Cerrar este menú"
    echo "  11) Apagar la máquina virtual"
    echo
    read -r -p "Número: " op || exit 0
    case "$op" in
        1) bash "$A/cable.sh" ;;
        2) bash "$A/revisar.sh" ;;
        3) bash "$A/copia.sh" ;;
        4) bash "$A/firmware.sh" ;;
        5) bash "$A/cps.sh" ;;
        6) bash "$A/guardar.sh" ;;
        7) bash "$A/volver.sh" ;;
        8) bash "$A/restaurar.sh" ;;
        9) bash "$A/recuperar.sh" ;;
        10) exit 0 ;;
        11) systemctl poweroff ;;
    esac
    echo; read -r -p "Enter para volver al menú " || exit 0
done
