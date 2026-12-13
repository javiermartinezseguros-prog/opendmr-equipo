#!/bin/bash
# Abre el CPS de la version actual
. "$(dirname "$0")/comun.sh"
echo "Abriendo el CPS de $V ..."
setsid google-chrome "$B/opendmr-cps.html" >/dev/null 2>&1 &
sleep 2
