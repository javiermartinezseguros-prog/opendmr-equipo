# La unica forma de grabar el firmware: por el cargador interno, desde 0xC000 (no toca arranque ni calibracion).
# Sirve igual si la radio tiene el firmware de fabrica, el nuestro o quedo a medio grabar.
# $1 = carpeta de la version
grabar() {
    local r
    while true; do
        apagar_radio
        if python3 -I "$1/tools/backup/dm32_dump.py" "$P" program "$1/opendmr.bin" --write --start 0xC000; then
            return 0
        fi
        echo
        echo ">>> HUBO UN ERROR AL GRABAR. Revisá la ficha del cable: repetirlo no hace daño."
        read -r -p "¿Repetir? (s/n) " r
        [ "$r" = "s" ] || return 1
    done
}

terminado() {   # $1 = nombre de la version grabada
    echo "$1" > "$H/herramientas/version.txt"
    echo; echo ">>> LISTO. Apagá y prendé la radio. Versión: $1"
    echo "    Si cambió de versión, cargá el español desde MiHandy (Idiomas > Instalar español)."
}
