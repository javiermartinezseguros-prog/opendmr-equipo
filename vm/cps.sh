#!/bin/bash
# Abre MiHandy, MiHandy del equipo (Web Serial: hace falta Google Chrome; el Chromium en snap de Ubuntu no sirve)
A="$(cd "$(dirname "$0")" && pwd)"
for M in "$A/../mihandy" "$A/../../mihandy" "$A/../../../mihandy"; do [ -f "$M/index.html" ] && break; done
[ -f "$M/index.html" ] || { echo "Falta la carpeta mihandy."; exit 1; }
NAV=""
for c in google-chrome google-chrome-stable chromium chromium-browser; do
    command -v "$c" >/dev/null 2>&1 && { NAV="$c"; break; }
done
[ -n "$NAV" ] || { echo "No encuentro Google Chrome."; exit 1; }
echo "Abriendo MiHandy ..."
setsid "$NAV" --new-window "file://$(cd "$M" && pwd)/index.html" >/dev/null 2>&1 &
sleep 2
