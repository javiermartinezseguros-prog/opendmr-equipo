#!/usr/bin/env python3
"""SOLO LEE el handy y dice si se le puede instalar nuestro firmware (OpenDMR para DM-32 / DM-32UV).

  python3 -I verificar.py CARPETA_DE_LA_VERSION PUERTO [--firmware opendmr.bin] [--guardar program.bin]
  python3 -I verificar.py --programa copia.bin            analiza una copia ya hecha (sin handy)

Salida: 0 compatible, 2 NO compatible, 3 no se pudo leer, 4 memorias correctas pero sin marca de DM-32
(programa borrado o a medio grabar, u otro equipo).
"""
import argparse
import os
import re
import sys

COMPATIBLE, NO_COMPATIBLE, SIN_LECTURA, SIN_MARCA = 0, 2, 3, 4
BOOT = 0xC000                       # debajo esta el arranque: el firmware se graba desde aca
DATOS_OK = {0x4018, 0x2018}         # las 25Q128 que inicia nuestro firmware (drivers/flash.c)
PROGRAMA_OK = {0x14: 1 << 20, 0x15: 2 << 20}


def que_tiene(programa):
    """Que firmware de DM-32 hay en la memoria de programa; None si no hay ninguna marca de DM-32."""
    if b'WaveX DM-32' in programa:
        return 'WaveX para DM-32'
    if b'DM-32UV' in programa and b'OpenDMR' in programa:
        return 'OpenDMR para DM-32'
    m = re.search(rb'DM32\.01\.[A-Z0-9]{2,3}\.\d{3}', programa)
    if m:
        return 'Baofeng de fabrica %s' % m.group().decode()
    return None


def firmware_sirve(datos, capacidad_programa):
    """None si el archivo es un OpenDMR de DM-32 que entra en la memoria; si no, el motivo."""
    if not (b'OpenDMR' in datos and b'DM-32UV' in datos and b'Radio:DM-32' in datos):
        return 'ese archivo no es un firmware OpenDMR para DM-32'
    if len(datos) > capacidad_programa - BOOT:
        return 'el firmware (%d bytes) no entra en la memoria del handy' % len(datos)
    return None


def leer_handy(version, puerto):
    """(id de la memoria de programa, id de la de datos, programa completo). Solo lee."""
    sys.path.insert(0, os.path.join(version, 'tools', 'backup'))
    import serial
    import dm32_dump as d

    port = serial.Serial(puerto, d.SLOW, timeout=2)
    d.wait_for_bootloader(port)            # si no es un HR_C7000, no contesta y se corta aca
    with open(d.DUMPER, 'rb') as f:
        d.upload(port, f.read())
    port.timeout = 3
    divisor = d.hello(port)
    if divisor is None:
        raise IOError('el lector no arranco en el handy')
    d.speed_up(port, divisor, 250000)
    id_programa = d.jedec_id(port, d.CHIPS['program'])
    id_datos = d.jedec_id(port, d.CHIPS['data'])
    capacidad = PROGRAMA_OK.get(id_programa[2])
    if not capacidad:
        return id_programa, id_datos, b''
    total = 1 << 20                         # el primer MB: ahi estan el arranque y el firmware
    programa, fallas = b'', 0
    while len(programa) < total:
        try:
            bloques = d.read_blocks(port, d.CHIPS['program'], len(programa),
                                    min(64, (total - len(programa)) // d.BLOCK))
        except IOError:
            d.drain(port)
            bloques = []
        antes = len(programa)
        for b in bloques:
            if b is None:
                break
            programa += b
        fallas = 0 if len(programa) > antes else fallas + 1
        if fallas >= 10:
            raise IOError('la lectura se corta: revisa la ficha del cable')
        print('\rleyendo %d%%' % (len(programa) * 100 // total), end='', flush=True)
    print()
    return id_programa, id_datos, programa


def informe(id_programa, id_datos, programa, firmware=None):
    capacidad = PROGRAMA_OK.get(id_programa[2], 0)
    datos = (id_datos[1] << 8) | id_datos[2]
    print()
    print('  Procesador        : HR_C7000 (contesto su cargador interno)')
    print('  Memoria de programa: %s  %s' % (id_programa.hex().upper(), 'bien' if capacidad else 'DESCONOCIDA'))
    print('  Memoria de datos   : %s  %s' % (id_datos.hex().upper(), 'bien' if datos in DATOS_OK else 'NO COMPATIBLE'))
    if not capacidad or datos not in DATOS_OK:
        print('\n>>> NO COMPATIBLE: nuestro firmware no maneja esas memorias. No se instala.')
        return NO_COMPATIBLE
    tiene = que_tiene(programa)
    print('  Firmware que tiene : %s' % (tiene or 'no lo reconozco'))
    if firmware is not None:
        motivo = firmware_sirve(firmware, capacidad)
        if motivo:
            print('\n>>> NO SE INSTALA: %s.' % motivo)
            return NO_COMPATIBLE
    if not tiene:
        print('\n>>> NO PUEDO CONFIRMAR que sea un DM-32: no encuentro ninguna marca.')
        return SIN_MARCA
    print('\n>>> COMPATIBLE: es un DM-32 y se le puede instalar OpenDMR.')
    return COMPATIBLE


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('version', nargs='?', help='carpeta de la version (de ahi sale el lector)')
    ap.add_argument('puerto', nargs='?')
    ap.add_argument('--firmware', help='el opendmr.bin que se quiere instalar')
    ap.add_argument('--guardar', help='guarda la memoria de programa leida (sirve de respaldo)')
    ap.add_argument('--programa', help='analiza una copia ya hecha, sin handy')
    a = ap.parse_args(argv)
    firmware = None
    if a.firmware:
        with open(a.firmware, 'rb') as f:
            firmware = f.read()
    if a.programa:
        with open(a.programa, 'rb') as f:
            programa = f.read()
        print('Firmware: %s' % (que_tiene(programa) or 'sin marca de DM-32'))
        return COMPATIBLE if que_tiene(programa) else SIN_MARCA
    if not a.version or not a.puerto:
        ap.error('faltan la carpeta de la version y el puerto')
    try:
        id_programa, id_datos, programa = leer_handy(a.version, a.puerto)
    except SystemExit as e:                 # asi corta el lector cuando el handy no contesta
        print('\n>>> NO PUDE LEER EL HANDY: %s' % e)
        print('    Revisa la ficha y que lo prendas cuando lo pide. Si sigue igual, puede no ser un DM-32.')
        return SIN_LECTURA
    except Exception as e:                  # cable desconectado, puerto ocupado...
        print('\n>>> NO PUDE LEER EL HANDY: %s' % e)
        return SIN_LECTURA
    if a.guardar and len(programa) == (1 << 20):
        with open(a.guardar, 'wb') as f:
            f.write(programa)
    return informe(id_programa, id_datos, programa, firmware)


if __name__ == '__main__':
    sys.exit(main())
