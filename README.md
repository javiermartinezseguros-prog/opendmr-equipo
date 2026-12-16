# OpenDMR «Equipo» — Baofeng DM-32UV

Firmware basado en [OpenDMR](https://github.com/va3bpf/OpenDMR) (VA3BPF / BG8AM, rama `develop`, commit 59c4b6e) con
funciones pensadas para búsqueda y trabajo en equipo:

- **Equipo**: hasta 8 compañeros con nombre, distancia y dirección (posiciones por DTMF, APRS o DMR).
- **Mapas sin conexión** con calles, agua y curvas de nivel, elegidos desde la sección «Mapas» de MiHandy.
- **Recorrido**: registro del camino, guardado en el handy.
- **Brújula** por GPS, **Buscar señal**, **Diagnóstico de canal**, **Espectro**, **Copiar frecuencia**.

> La mayoría de estas funciones compila pero **todavía no está probada en uso real**. Cargar firmware es bajo tu
> responsabilidad: hacé antes una copia completa de tu radio.

## Protección del equipo

Los scripts de `vm/` leen el handy antes de grabar y **no dejan instalar** si no es un DM-32 compatible
(`vm/verificar.py`). Está probado con copias reales y un handy simulado, no todavía con uno conectado.

## Uso no comercial

Se mantiene la licencia de OpenDMR (`LICENSE`): **prohibido el uso comercial**. Ver también `NOTICE`.

## Qué hay

| Carpeta | Contenido |
|---|---|
| `src/`, `tools/`, `docs/` | Firmware (lo agregado lleva el comentario `OWN`) |
| `mihandy/` | **MiHandy**, el programa para programar el Baofeng DM-32UV |
| `vm/` | Scripts de la máquina virtual Linux (menú, respaldo, carga, recuperación) |
| `windows/` | Ayudas para compilar en Windows sin Python ni sh |
| `manual/` | Manual de funciones e instalación, en PDF |

## Compilar

Faltan los submódulos, que no se copian acá (ver `.gitmodules`):
[dmr-vocoder](https://github.com/va3bpf/dmr-vocoder) en `vocoder/` y [p25-core](https://github.com/va3bpf/p25-core)
en `p25/`. Con el compilador C-SKY (`csky-elfabiv2-gcc`): `make -C src`. En Windows sin `sh`: ver `windows/`
(los scripts tienen rutas fijas: ajustalas).

Esos submódulos tienen su propia licencia. En «Releases» hay una versión armada para probar, con las licencias; uso no comercial.

## Programar el Baofeng DM-32UV con MiHandy

MiHandy es el CPS de este equipo: canales, zonas de 80, contactos, mensajes, satélites, temas, mapas, IDs DMR e idioma español.

1. En «Releases», bajá `MiHandy.zip` y descomprimilo (o usá los kits, que ya lo traen).
2. Abrí `index.html` con Google Chrome o Edge.
3. Conectá el cable, prendé el handy, **Leer de la radio** y guardá esa copia antes de cambiar nada.

Necesita este firmware OpenDMR. Probado en Linux; en Windows todavía no. Detalles y licencia: `mihandy/LEEME.md`.

Mapas: © colaboradores de OpenStreetMap. Alturas: AWS Terrain Tiles (SRTM).

## Cargar en tu handy

En «Releases» hay dos kits listos: **Kit-Ubuntu.zip** (ver [ubuntu/](ubuntu/LEEME.md)) y **Kit-VM.zip**, para máquina virtual (ver [vm/](vm/LEEME.md)).
