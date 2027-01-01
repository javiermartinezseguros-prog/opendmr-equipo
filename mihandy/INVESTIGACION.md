# Investigación: lo que falta en MiHandy (16/12/2026)

Fuente: código del firmware OpenDMR (repo público) y los datos leídos del handy.

## Resumen

| Sección | ¿Está en el archivo .opendmr? | Dificultad | Orden sugerido |
|---|---|---|---|
| Mensajes predefinidos | Sí, 0x30000 | Baja | 1 |
| Satélites | Sí, bloque propio tipo 3 | Media | 2 |
| Temas | Sí, bloque propio 0x44540007 | Media | 3 |
| Bandejas de mensajes (leer) | Sí | Baja | 4 |
| Mapas | No (memoria aparte) | Media: ya hay código propio (`mapas.js`) | 5 |
| IDs DMR | No (memoria aparte) | Media-alta | 6 |
| Idiomas | No (direcciones directas) | Alta | 7 |
| Instalar firmware | No | Alta, con riesgo para el equipo | último |

## Mensajes (services/sms.h)
- 0x30000: marca `SMS1` (0x31534D53). Sin la marca el firmware no muestra nada.
- 0x30040: 16 frases de 64 bytes, UTF-8, terminadas en 0; libre = 0xFF. Máximo 63 bytes (los acentos ocupan 2).
- 0x31000 recibidos y 0x35000 enviados: 32 registros de 512 bytes (`sms_t`): usado 0xA5, no leído 0xFF, modo, estado, orden, hora UTC, origen, destino, grupo, texto.
- Hoy: 1 frase cargada, 1 mensaje enviado.
- Cuidado al escribir: el handy puede recibir un mensaje entre la lectura y la escritura. Escribir solo las frases.

## Satélites (services/satellite.c)
- Bloque tipo 3 dentro de los datos propios (0x20000, firma `OpenGD77`), largo 2520; hasta 25 registros de 100 bytes.
- Registro: nombre 8; TLE línea 1 comprimida 12; línea 2 comprimida 28; subida y bajada de voz; tono y tono de activación; APRS; otra. Frecuencias de 4 bytes.
- TLE comprimido: 2 caracteres por byte, alfabeto `0123456789. +-*`.
- Hoy: 17 satélites (ISS, SO-50, AO-91, AO-123, PO-101, LilacSat, AO-27, SONATE-2, TEVEL2-1 a 9).
- Para calcular pases usa la ubicación de los ajustes (ya cargada).
- Plan: listar y editar frecuencias y tonos; «Actualizar órbitas» desde celestrak.org (internet) o pegando el TLE. Para internet hay que abrir `connect-src` solo a ese sitio.
- Confirmado con los datos reales: frecuencias en Hz, tonos en décimas de Hz. Hecho en 0.9.0.

## Temas (graphics/theme.c)
- Bloque 0x44540007, largo 956: versión 1, cantidad, 2 ceros, y hasta 14 entradas de 68 bytes.
- Entrada: id (0-5 incluidos, 0x40+n propios, hasta 8), marcas (1 oscuro, 2 oculto, 4 recoloreado), 2 ceros, nombre 16, y 16 colores RGB.
- Colores: fondo, líneas, apagado, texto tenue, etiqueta, secundario, texto, acento, recepción, transmisión, aviso, blanco, sobre acento, panel, texto del panel, etiqueta del panel.
- Hoy: hay un tema incluido modificado (id 3).
- Plan: 16 selectores de color con vista previa; necesita copiar los colores de los 6 temas incluidos.

## IDs DMR (services/dmr_ids.c)
- Base desde la dirección 0x50000 y 0xD8000, fuera de lo que guarda el archivo. Se escribe directo en la radio.
- Fuente: https://radioid.net/static/user.csv (unos 310.000 IDs, ~3,5 MB); conviene filtrar por prefijo (722 Argentina).
- Falta estudiar el formato propio con ciudad y país (`ODID`, tools/ids/id_db.py).

## Zonas de 80 canales (resuelto en 0.8.0)
El firmware ya lo admite: usa 80 si el byte 0x806F vale 0 a 4. No se modificó el firmware.
MiHandy reacomoda las zonas (0x8030, 68 × 176 bytes). Ese lugar estaba libre en todas las copias revisadas.

## Lugar libre
Datos propios (imagen, satélites, temas, etc.): quedan unos 23 KB de 64 KB.

## No verificado
Nada de este documento se probó escribiendo en el handy.
