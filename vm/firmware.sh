#!/bin/bash
# INSTALAR O ACTUALIZAR, guiado:
#   1) elegis el archivo (el ZIP de la version, o su opendmr.bin)
#   2) lee el handy y comprueba que sea compatible (si no, no deja seguir)
#   3) respalda la radio
#   4) graba el firmware
# Si algo falla antes del paso 4, la radio no se toca.  Uso: firmware.sh [archivo]
. "$(dirname "$0")/comun.sh"
. "$(dirname "$0")/grabar.sh"

elegir() {   # abre el explorador de archivos y devuelve la ruta elegida
    local t="Elegí el firmware: el ZIP o el archivo opendmr.bin" f
    if command -v zenity >/dev/null; then
        zenity --file-selection --title="$t" --filename="$H/" 2>/dev/null
    elif command -v qarma >/dev/null; then
        qarma --file-selection --title="$t" --filename="$H/" 2>/dev/null
    else
        echo "Escribí o arrastrá hasta acá el ZIP (o el opendmr.bin):" >&2
        read -r f
        f="${f%"${f##*[![:space:]]}"}"; f="${f#\'}"; f="${f%\'}"; f="${f#file://}"
        printf '%s\n' "$f"
    fi
}

echo "===== INSTALAR O ACTUALIZAR EL FIRMWARE ====="
echo "Versión actual: $V"
echo
ARCHIVO="$1"
[ -n "$ARCHIVO" ] || ARCHIVO="$(elegir)"
[ -n "$ARCHIVO" ] || salir "No elegiste ningún archivo."
[ -f "$ARCHIVO" ] || salir "No encuentro el archivo: $ARCHIVO"

case "$ARCHIVO" in
    *.zip|*.ZIP)
        N="$(basename "$ARCHIVO")"; N="${N%.*}"; N="$(printf '%s' "$N" | tr -c 'A-Za-z0-9._-' '-')"
        DEST="$H/$N"
        [ -e "$DEST" ] && DEST="$H/$N-$(date +%H%M%S)"
        echo "Descomprimiendo en $(basename "$DEST") ..."
        python3 -I -m zipfile -e "$ARCHIVO" "$DEST" || salir "El ZIP no se pudo descomprimir."
        BIN="$(find "$DEST" -maxdepth 3 -type f -name opendmr.bin | head -1)"
        [ -n "$BIN" ] || salir "Ese ZIP no trae opendmr.bin: no es un paquete de firmware."
        ;;
    */opendmr.bin)
        BIN="$ARCHIVO"
        case "$BIN" in "$H"/*/opendmr.bin) ;; *) salir "Ese opendmr.bin está suelto. Elegí el ZIP de la versión." ;; esac
        ;;
    *) salir "Solo sirve el ZIP de la versión o el archivo llamado opendmr.bin (nunca otro .bin)." ;;
esac

BN="$(dirname "$BIN")"
VN="${BN#"$H"/}"
[ -f "$BN/tools/backup/dm32_dump.py" ] || salir "Faltan las herramientas (tools/) junto al firmware."
echo
echo "Versión nueva : $VN"
echo "Huella        : $(sha256sum "$BIN" | cut -c1-16)"

soltar_cable
hay_cable || salir "Conectá el cable y probá de nuevo."
confirmar "Batería cargada y cable bien puesto." || exit 0

D="$H/respaldo-radio/antes-de-actualizar-$(date +%Y-%m-%d_%H%M%S)"
mkdir -p "$D" || salir "No pude crear la carpeta del respaldo."
ULT="$(ls -t "$(xdg-user-dir DOWNLOAD 2>/dev/null)"/*.opendmr 2>/dev/null | head -1)"
[ -n "$ULT" ] && cp "$ULT" "$D/" && echo "Copiado tu último archivo de MiHandy: $(basename "$ULT")"

# --- compatibilidad (de paso guarda la memoria de programa) ---
revisar_handy "$BIN" "$D/program.bin"
case $? in
    0) ;;
    3) salir "No se pudo leer el handy: sin esa revisión no se instala." ;;
    *) salir "Este equipo NO es compatible (o no se puede confirmar): no se instala, para cuidarlo." ;;
esac

# --- respaldo de datos y calibracion ---
ANTERIOR="$(ls -t "$H"/respaldo-radio/*/data*.bin 2>/dev/null | head -1)"
HACER=s
if [ -n "$ANTERIOR" ]; then
    echo
    echo "Ya hay una copia completa de datos: $(basename "$(dirname "$ANTERIOR")")"
    read -r -p "¿Hacer otra ahora? Son unos 15 minutos. (s/n) " HACER
    echo "Ojo: esa copia solo sirve si es de ESTE MISMO handy."
    [ "$HACER" = "n" ] && { confirmar "¿Es de este mismo handy?" || HACER=s; }
fi
if [ "$HACER" != "n" ]; then
    while true; do
        apagar_radio
        python3 -I "$BN/tools/backup/dm32_dump.py" "$P" data "$D/data.bin" \
            && [ "$(stat -c %s "$D/data.bin" 2>/dev/null)" = "16777216" ] && break
        read -r -p "*** El respaldo falló. ¿Probar de nuevo? (s/n) " r
        [ "$r" = "s" ] || salir "Sin respaldo no se actualiza."
    done
fi
( cd "$D" && sha256sum -- * > sha256.txt )
echo ">>> RESPALDO LISTO: respaldo-radio/$(basename "$D")"

# --- carga ---
grabar "$BN" || { echo ">>> Quedó sin actualizar. Si la radio no arranca: opción 9 del menú."; exit 1; }
terminado "$VN"
