#!/bin/bash
# Pide a Windows que lleve el cable USB a esta maquina virtual (la VM sola no puede hacerlo)
. "$(dirname "$0")/comun.sh"
A="$(dirname "$0")"
if [ -e "$P" ]; then
    echo "El cable ya está acá ($P). No hace falta hacer nada."; exit 0
fi
rm -f "$A/respuesta-cable.txt"
echo "Le pido a Windows que traiga el cable..."
: > "$A/pedido-cable.txt"
for i in $(seq 1 45); do
    [ -f "$A/respuesta-cable.txt" ] && break
    sleep 1
done
if [ ! -f "$A/respuesta-cable.txt" ]; then
    rm -f "$A/pedido-cable.txt"
    echo ">>> Windows no contestó. Falta el vigilante: en Windows abrí"
    echo "    5-Llevar-cable-a-la-VM.bat (hace lo mismo)."
    exit 1
fi
cat "$A/respuesta-cable.txt"; echo
sleep 3
if [ -e "$P" ]; then echo "Listo: ahora veo $P."; else echo ">>> Todavía no aparece $P. Mirá el mensaje de arriba."; fi
