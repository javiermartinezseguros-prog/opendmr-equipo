#!/bin/bash
# Prueba los scripts del menu sin handy: un python3 falso anota lo que se habria ejecutado.
#   bash simular.sh            (desde Git Bash en Windows)
A="$(cd "$(dirname "$0")" && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/h/herramientas" "$T/h/V2/tools/backup" "$T/h/V1/tools/backup" "$T/h/respaldo-radio/copia1"
cp "$A"/*.sh "$A/verificar.py" "$T/h/herramientas/"
for v in V1 V2; do echo x > "$T/h/$v/opendmr.bin"; echo x > "$T/h/$v/tools/backup/dm32_dump.py"; done
echo V2 > "$T/h/herramientas/version.txt"
head -c 1048576 /dev/zero > "$T/h/respaldo-radio/copia1/program.bin"
head -c 16777216 /dev/zero > "$T/h/respaldo-radio/copia1/data.bin"
cat > "$T/bin/python3" <<'FIN'
#!/bin/bash
echo "$*" >> "$LOG"
case "$*" in
    *verificar.py*--programa*) exit 0 ;;
    *verificar.py*) exit "${REVISION:-0}" ;;
    *" data "*) for a in "$@"; do case "$a" in *.bin) [[ "$*" == *--write* ]] || head -c 16777216 /dev/zero > "$a" ;; esac; done ;;
esac
exit 0
FIN
chmod +x "$T/bin/python3"
export PATH="$T/bin:$PATH" HANDY_DIR="$T/h" HANDY_PUERTO="$T/cable" LOG="$T/log"
touch "$T/cable"
fallas=0
caso() {   # nombre, script, codigo de la revision, entradas, argumento, "graba" o "nograba"
    : > "$LOG"
    echo V2 > "$T/h/herramientas/version.txt"
    printf "$4" | REVISION=$3 bash "$T/h/herramientas/$2" $5 > "$T/salida" 2>&1
    if grep -q -- "--write" "$LOG"; then r=graba; else r=nograba; fi
    if [ "$r" = "$6" ]; then echo "OK   $1"; else echo "MAL  $1 (esperaba $6)"; cat "$T/salida"; fallas=$((fallas + 1)); fi
}
BIN="$T/h/V1/opendmr.bin"
caso "instalar: compatible"                 firmware.sh 0 'SI\nn\nSI\n\n'  "$BIN" graba
caso "instalar: NO compatible no graba"     firmware.sh 2 'SI\n\n'          "$BIN" nograba
caso "instalar: no se pudo leer no graba"   firmware.sh 3 'SI\n\n'          "$BIN" nograba
caso "instalar: sin marca no graba"         firmware.sh 4 'SI\n\n'          "$BIN" nograba
caso "volver: compatible"                   volver.sh   0 '2\nSI\n\n\n'    ""     graba
caso "volver: NO compatible no graba"       volver.sh   2 '2\nSI\n\n'       ""     nograba
caso "recuperar: compatible"                recuperar.sh 0 '1\n\n\n'        ""     graba
caso "recuperar: sin marca, sin confirmar"  recuperar.sh 4 '1\n\nno\n'      ""     nograba
caso "recuperar: sin marca, confirmando"    recuperar.sh 4 '1\n\nES UN DM32\n\n' "" graba
caso "recuperar: NO compatible no graba"    recuperar.sh 2 '1\n\n'          ""     nograba
caso "restaurar: compatible"                restaurar.sh 0 '1\n\nSI\n\nno\n' ""   graba
caso "restaurar: NO compatible no graba"    restaurar.sh 2 '1\n\n'          ""     nograba
caso "revisar nunca graba"                  revisar.sh  0 '\n'              ""     nograba
: > "$LOG"
if printf '10\n' | bash "$T/h/herramientas/menu.sh" 2>&1 | grep -q "11) Apagar la máquina virtual"; then
    echo "OK   menú: apagar es la última opción y 10 cierra"; else echo "MAL  menú"; fallas=$((fallas + 1)); fi
echo "fallas: $fallas"
exit $fallas
