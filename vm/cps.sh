#!/bin/bash
# Abre el CPS de la version actual
. "$(dirname "$0")/comun.sh"
echo "Abriendo el CPS de $V ..."
[ -f "$B/opendmr-cps.html" ] || bash "$(dirname "$0")/cps-mapas.sh" "$B" || exit 1
setsid google-chrome "$B/opendmr-cps.html" >/dev/null 2>&1 &
sleep 2
