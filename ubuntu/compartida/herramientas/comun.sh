# Datos y funciones que usan todos los scripts. La version actual se lee de version.txt
# H = la carpeta que contiene "herramientas" (en la maquina virtual era /media/sf_compartida)
H="${HANDY_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
# P = el puerto del cable. Si no se indica, el cable Prolific; si no, /dev/ttyUSB0
if [ -n "$HANDY_PUERTO" ]; then
    P="$HANDY_PUERTO"
else
    p="$(ls /dev/serial/by-id/*Prolific* 2>/dev/null | head -1)"
    if [ -n "$p" ]; then P="$(readlink -f "$p")"; else P=/dev/ttyUSB0; fi
fi
V="$(tr -d '\r\n' < "$H/herramientas/version.txt")"
B="$H/$V"

hay_cable() {
    [ -e "$P" ] && return 0
    echo ">>> No veo el cable ($P). Usá la opción 1 del menú."
    return 1
}

# MiHandy (Chrome) tiene que soltar el puerto. En una PC de verdad NO se cierra Chrome a la fuerza:
# se te pide que cierres la ventana de MiHandy.
soltar_cable() {
    local r
    while [ -e "$P" ] && fuser -s "$P" 2>/dev/null; do
        echo ">>> El cable lo está usando otro programa (seguramente MiHandy en Chrome)."
        read -r -p "    Cerrá la ventana de MiHandy y apretá Enter (o escribí n para cancelar): " r || exit 1
        [ "$r" = "n" ] && { echo "No se hizo nada."; exit 1; }
    done
    return 0
}

confirmar() {
    read -r -p "$1 Escribí SI para seguir: " r
    [ "$r" = "SI" ] || [ "$r" = "si" ] || { echo "No se hizo nada."; return 1; }
}

salir() { echo; echo ">>> $1"; echo "    No se escribió nada en la radio."; exit 1; }

apagar_radio() {
    echo
    read -r -p ">>> APAGÁ la radio y apretá Enter. Cuando lo pida, prendela SIN tocar teclas (pantalla negra: es normal) "
}

# carpetas de firmware disponibles, la mas nueva primero
versiones() {
    local d
    for d in $(ls -dt "$H"/*/ 2>/dev/null); do
        d="${d%/}"
        [ -f "$d/opendmr.bin" ] && [ -f "$d/tools/backup/dm32_dump.py" ] && basename "$d"
    done
}

elegir_de_lista() {   # $1 = titulo; el resto, las opciones. Deja la elegida en ELEGIDA
    local t="$1" n=1 x r
    shift
    [ $# -gt 0 ] || return 1
    echo "$t"
    for x in "$@"; do echo "  $n) $x"; n=$((n + 1)); done
    read -r -p "Número (Enter para cancelar): " r
    case "$r" in ''|*[!0-9]*) return 1 ;; esac
    { [ "$r" -ge 1 ] && [ "$r" -le $# ]; } || return 1
    ELEGIDA="${!r}"
}

# Lee el handy (sin escribir) y dice si es compatible.
# $1 = opendmr.bin que se quiere instalar (o "")   $2 = donde guardar la memoria de programa (o "")
# Devuelve: 0 compatible, 2 NO compatible, 3 no se pudo leer, 4 sin marca de DM-32
revisar_handy() {
    local lector="$B" extra=()
    [ -f "$lector/tools/backup/dm32_dump.py" ] || lector="$H/$(versiones | head -1)"
    [ -n "$1" ] && extra+=(--firmware "$1")
    [ -n "$2" ] && extra+=(--guardar "$2")
    echo
    echo "--- Revisión del handy (solo lee, 1 minuto) ---"
    apagar_radio
    python3 -I "$H/herramientas/verificar.py" "$lector" "$P" "${extra[@]}"
}
