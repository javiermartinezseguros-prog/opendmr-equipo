#!/bin/bash
# Volver a una version anterior de nuestro firmware (canales y calibracion no se tocan)
. "$(dirname "$0")/comun.sh"
. "$(dirname "$0")/grabar.sh"
echo "===== VOLVER A UNA VERSIÓN ANTERIOR ====="
echo "Versión actual: $V"
echo
elegir_de_lista "Versiones guardadas (la más nueva primero):" $(versiones) || salir "No elegiste ninguna."
soltar_cable; hay_cable || salir "Conectá el cable y probá de nuevo."
confirmar "Vas a grabar $ELEGIDA. Batería cargada y cable bien puesto." || exit 0
revisar_handy "$H/$ELEGIDA/opendmr.bin" ""
case $? in
    0) ;;
    3) salir "No se pudo leer el handy." ;;
    *) salir "El equipo no es compatible (o no se puede confirmar)." ;;
esac
grabar "$H/$ELEGIDA" || exit 1
terminado "$ELEGIDA"
