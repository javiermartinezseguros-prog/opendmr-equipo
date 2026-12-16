#!/bin/bash
# Abre el CPS de la version actual (Web Serial: hace falta Google Chrome; el Chromium en snap de Ubuntu no sirve)
. "$(dirname "$0")/comun.sh"
NAV=""
for c in google-chrome google-chrome-stable chromium chromium-browser; do
    command -v "$c" >/dev/null 2>&1 && { NAV="$c"; break; }
done
[ -n "$NAV" ] || { echo "No encuentro Google Chrome. Corré preparar-ubuntu.sh (una vez) y vuelve a probar."; exit 1; }
[ -f "$B/opendmr-cps.html" ] || { echo "No encuentro $B/opendmr-cps.html"; exit 1; }
echo "Abriendo el CPS de $V ..."
setsid "$NAV" --new-window "file://$B/opendmr-cps.html" >/dev/null 2>&1 &
sleep 2
