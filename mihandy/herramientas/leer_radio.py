#!/usr/bin/env python3
"""Lee el codeplug del DM-32UV (OpenDMR prendido, pantalla normal) y lo guarda como .opendmr.
SOLO LEE: el único pedido que manda es 'R'.   leer_radio.py <puerto> <salida.opendmr>"""
import sys, serial
REGIONES = [(0x0000, 0xB000), (0x20000, 0x30000), (0x30000, 0x39000), (0x9B000, 0xAF000)]  # las que usa un codeplug
TAM, BLOQUE = 0xAF000, 1024

def leer(s, area, dir_, largo):
    for intento in range(3):
        s.reset_input_buffer()
        s.write(bytes([0x52, area]) + dir_.to_bytes(4, "big") + largo.to_bytes(2, "big"))
        cab = s.read(3)
        if len(cab) == 3 and cab[0] == 0x52:
            n = int.from_bytes(cab[1:], "big")
            datos = s.read(n)
            if len(datos) == n:
                return datos
    raise SystemExit(f"La radio no contesta bien (zona {area}, dirección {dir_:#x}). No se escribió nada.")

puerto, salida = sys.argv[1:3]
with serial.Serial(puerto, 115200, timeout=2, exclusive=True) as s:
    info = leer(s, 9, 0, 64)
    print("radio tipo", int.from_bytes(info[4:8], "little"), "| firmware", info[8:24].split(b"\0")[0].decode(), "| armado", info[24:40].split(b"\0")[0].decode())
    img = bytearray(b"\xff" * TAM)
    for ini, fin in REGIONES:
        for d in range(ini, fin, BLOQUE):
            n = min(BLOQUE, fin - d)
            trozo = leer(s, 1, d, n)
            if len(trozo) != n:
                raise SystemExit("Lectura incompleta. No se escribió nada.")
            img[d:d + n] = trozo
        print(f"leído {ini:#07x}-{fin:#07x}")
with open(salida, "xb") as f:   # nunca pisa un archivo
    f.write(b"OPENDMR-CPS 1\n" + img)
print("guardado:", salida)
