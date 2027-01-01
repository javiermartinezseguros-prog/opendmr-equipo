# Cambios

## 0.33.0
- **Nuevo**: UV-32, «Transmisión ancha» se prende y apaga desde Radio (hace falta Austral 1.5).

## 0.32.0
- **Arreglo**: Repetidoras del UV-32 contaba como «en la radio» las de la planilla recién elegida, antes de escribirlas.
- **Arreglo**: repetidoras de ENACOM: la descarga directa la bloqueaba el navegador; ahora se abre la página, se baja el `.xlsx` y se elige en «Elegir la planilla».
- **Nuevo**: en Repetidoras y Satélites del UV-32, «Traer la posición de la radio» llena latitud y longitud con la guardada en la radio.
- **Arreglo**: la pantalla Satélites del UV-32 no abría (error al armar la tabla).
- **Nuevo**: Bluetooth del UV-32: encender y apagar desde el CPS (hace falta Austral 1.1).
- El CPS muestra «Austral Hornero 1.1» como firmware, en lugar de «WaveX 9.4».
- **Arreglo**: las opciones de «GPS por DTMF» estaban corridas respecto de la radio; ahora son las mismas, y se suma «Enviarla por».

## 0.31.2 (31/12/2026)

- **Arreglo real**: el archivo de idioma español del DM-32UV (`idioma_es.js`) estaba desactualizado desde hace varias versiones del firmware: le faltaban 82 textos nuevos (SSTV entero, "Enviarla sola" de la posición por DTMF, ajustes de scan, mapa QR, detección de frecuencia, identificar modo, entre otros) — la radio, al no encontrarlos en el casillero de español que cargaste, los mostraba en inglés, aunque el resto del menú esté en español. Se sincronizó con `tools/text/languages/es.json` del repositorio del firmware (la fuente real de las traducciones) y se tradujeron a mano los 54 textos que tampoco estaban ahí todavía. **Hay que volver a instalar el idioma español desde MiHandy** (DM-32UV → Idioma) para que se vea el arreglo; no alcanza con tener ya el español cargado de antes. No hay ningún control automático que avise si el firmware vuelve a agregar textos sin su traducción — hay que repetir esta revisión a mano cuando pase.

## 0.31.1 (30/12/2026)

- **Arreglo real**: "Instalar firmware" del DM-32UV (paso 3, Escribir en la radio) fallaba siempre que el archivo traía `opendmr_data.bin` (letras con tilde/voz digital), con "Sector 0x80201000: la dirección queda fuera del área del firmware." El "instalador" embebido en `firmware.js` (`UPDATER_B64`, el programa que se sube a la RAM de la radio para grabar los sectores) era una copia vieja de `tools/debug/updater/updater.bin`, de antes de que el firmware (OpenDMR, "Firmware data in the data flash") supiera escribir la memoria de datos aparte (`choose_chip`/`DATA_FLAG`): rechazaba cualquier sector con esa dirección. Reemplazado por el binario actual (recompilado y comparado con el que ya está en el repo del firmware: igual, bit a bit) y actualizada la prueba que tenía el tamaño viejo (3496 bytes) grabado a mano. Si el firmware del DM-32UV vuelve a cambiar su `tools/debug/updater/updater.bin`, hay que repetir este paso a mano: no hay control automático que avise del desfasaje.

## 0.31.0 (30/12/2026)

- **Nuevo**: dentro de "Ajustes de radio" del DM-32UV, un interruptor "Radio FM comercial (87,5–108 MHz)": bloqueada para siempre una vez escrita, ni desde el menú de la propia radio se puede volver a prender (como el que ya tenía el UV-32). Hizo falta firmware nuevo: un bloque propio de datos (`CUSTOM_DATA_TYPE_FM_BROADCAST_BLOCKED`, un byte, que la radio nunca escribe) que `fm_radio.c` revisa al abrir esa pantalla; compila limpio (`fuente-v2`, con el toolchain csky instalado en esta PC). Pensado para cuando se le pone una antena exterior: ese chip de FM comercial queda totalmente afuera, sin que nadie lo prenda sin querer. **Sin probar en una radio real.**
- **Arreglo real** (encontrado al revisar antes de subir, no tenía que ver con lo de arriba): `codeplug.js` (zonas) usaba `ajustes.js` sin cargarlo primero. En la radio no se notaba (los dos ya estaban cargados cuando se usa de verdad), pero rompía las pruebas automáticas; ahora `ajustes.js` se carga primero y `codeplug.js` lo pide explícitamente. De paso, dos pruebas de escritura (`radio.test.js`) estaban desactualizadas desde que "escribir" empezó a avisar qué se protegió (0.24.5) y seguían comparando contra el resultado viejo.

## 0.30.0 (30/12/2026)

- **Nuevo**: dentro de "Baofeng UV-32", una sección "Repetidoras y satélites" con dos pantallas - lo último que faltaba de `wavexradio.com` para programar y flashear el UV-32 siempre desde MiHandy, sin otra página ni internet:
  - **Repetidoras**: arma la lista de REPEAT desde cualquier planilla (CSV, TSV o con punto y coma) con la frecuencia de salida, la de entrada o el corrimiento, el tono, la señal distintiva, latitud y longitud - la misma que entrega un coordinador de repetidoras o un sitio como RepeaterBook (`uv32_repetidores.js`, con sus pruebas en `pruebas/uv32_repetidores.test.js`) - y la escribe entera en la radio (bloque "RPXB", ordenada por frecuencia como la necesita el firmware). Ahora también entiende el formato grados-minutos-segundos de las coordenadas ("31°21′56″S") y nombres de columna con la unidad entre corchetes ("Frecuencia de Salida [MHz]"), además del decimal y los paréntesis de siempre.
  - **Bajar de ENACOM**: un botón alternativo a elegir la planilla, que trae de `enacom.gob.ar` el listado oficial y gratis de "Estaciones repetidoras autorizadas" (de todo el país) y se queda con las que están cerca de tu posición, según el radio elegido. No hace falta cuenta ni token: ENACOM lo publica como un archivo .xlsx en su propia página, sin API - MiHandy lo lee él solo (`enacom.js`, un lector de .xlsx propio sin ninguna librería, con sus pruebas contra un archivo real de ENACOM en `pruebas/enacom.test.js`). Se evaluó usar RepeaterBook primero, pero sus propios términos no permiten un buscador de "repetidoras cercanas" sin permiso escrito aparte, y su API para el resto del mundo no busca por posición; ENACOM es una fuente oficial, gratuita y sin esa restricción. Es el único lugar de todo MiHandy que toca internet por su cuenta sin que lo pidas antes con un botón aparte (como ya hacía "Actualizar órbitas" en Satélites del DM-32UV).
  - **Satélites**: hasta 16 del Catálogo que ya trae MiHandy (el mismo de la sección Satélites del DM-32UV, con su propio TLE; "Pegar TLE" lo refresca a mano, sin internet), con tu posición calcula las próximas pasadas (acimut, elevación y velocidad radial para el Doppler) y las escribe en la radio (bloque "SAXB") para la app SAT. A diferencia del DM-32UV (que guarda el TLE y calcula él solo: su chip tiene más lo que el del UV-32 no tiene, punto flotante y división), el UV-32 no puede calcular una órbita - el cálculo que antes hacía wavexradio.com/satellites ahora lo hace MiHandy, en la PC (`uv32_satelites.js`, con sus pruebas en `pruebas/uv32_satelites.test.js`). **Es un propagador propio simplificado** (elementos keplerianos con el arrastre secular de SGP4 - nodo, perigeo, anomalía media - y el frenado atmosférico de primer orden; no el SGP4 completo), verificado con cuentas propias (altura y velocidad físicamente sanas, vuelve cerca de donde empezó después de una órbita, fechas julianas y tiempo sidéreo contra los valores de siempre) pero **nunca comparado contra un rastreador real** (acá no hay internet para hacerlo): antes de una pasada de verdad, conviene chequear un horario contra uno conocido.
  - Ninguna de las dos pantallas se probó con una radio real.

## 0.29.0 (30/12/2026)

- **Nuevo**: dentro de "Baofeng UV-32" → "Firmware", una segunda pantalla "Instalar firmware" — graba un `wavex-uv32.bin` ya compilado directo en el handy por el cable, hablando con el cargador de fábrica del chip (los primeros 4 KB de la flash, protegidos y nunca tocados por el firmware), nunca con lo que esté corriendo. Mismo protocolo que ya usaban `instalar-es.html` (el flasher propio en español del repo del firmware) y el flasher público de WaveX, documentado en `docs/HARDWARE.md` ("Update loader"): se reusó ese protocolo tal cual, sin inventar nada (`uv32_firmware.js`, con sus propias pruebas en `pruebas/uv32_firmware.test.js`). A diferencia del cargador del DM-32UV (`bootloader.js`), este no sabe leer nada de la radio: "verificar" es solo mirar el archivo elegido (tamaño, puntero de pila, punto de entrada), sin tocar el cable, y se hace solo al elegirlo. Con esto, instalar firmware y programar cualquiera de los dos handys (DM-32UV y UV-32) se hace siempre desde MiHandy, sin otra página aparte. **Nunca probado con una radio real.**

## 0.28.0 (28/12/2026)

- **Nuevo**: la sección "Ajustes" del UV-32 se reparte ahora en "Pantalla y sonido", "Radio", "Bluetooth" y "GPS y APRS", agrupadas junto con "Contactos DTMF" y "Mapas" como ya se organiza el menú del DM-32UV — mismo dato de fondo (una sola lectura/escritura de la página de Ajustes), solo cambia cómo se ve. "Bluetooth" por ahora no tiene nada para cambiar desde acá.
- **Nuevo**: "Contactos DTMF" — una lista chica (hasta 32) de nombre + ID MDC, guardada en la radio (bloque "DTCB" nuevo en su memoria). Cuando un colega manda su posición por DTMF, el UV-32 ya busca su nombre ahí y lo muestra con distancia y rumbo en la pantalla de Waypoints del handy (antes solo se veían los waypoints manuales). Hizo falta firmware nuevo: el UV-32 solo mandaba esa posición por DTMF, nunca la recibía — ahora también la decodifica (reutilizando el detector de DTMF que el chip de la radio ya trae, no hizo falta nada como el detector de tonos por software que usa el DM-32UV). Probado con pruebas automáticas (protocolo) y compilado contra una radio simulada; falta probarlo con una radio real.
- **Nuevo**: en "Radio", apagar la radio FM comercial (87.5–108 MHz) — saca el menú y el botón del handy. En "GPS y APRS", una frecuencia propia para APRS en MHz, además de las 7 de la lista (por ejemplo, una de CEPA); `*` en el handy siempre vuelve a la lista si hacía falta.
- **Para que entre todo esto**: el firmware del UV-32 tiene muy poco lugar libre (apenas 120 KB en total). Se sacaron los juegos (Snake, Pac-Man, Tetris) del firmware de fábrica para hacer lugar — siguen disponibles como módulo opcional en "Firmware a medida". Un mapa dibujado en la pantalla del handy (como el del DM-32UV) no entra ni sacando los juegos; queda pendiente.

## 0.27.0 (28/12/2026)

- **Nuevo**: en "General", una ubicación fija (latitud/longitud) para que el APRS tenga algo que mandar cuando la radio no agarra señal de GPS (usa `settings.location_lat/lon`, lo mismo que escribe el GPS interno cuando sí tiene señal — `services/aprs.c fixed_position()` ya lo usaba de respaldo, pero el CPS no lo exponía). «Usar mi ubicación» la completa sola, pidiéndosela al navegador.
- **Nuevo**: sección "Baofeng UV-32" (menú "Otra radio"), para el UV-32 con el firmware propio en español (WaveX). No necesita tener un codeplug del DM-32UV abierto: conectá la radio por el cable (en TOOLS → Website link, o en la pantalla de inicio en 8.5+) para leer o armar su lista de canales (hasta 1000: frecuencia, nombre, corrimiento, modo, potencia, tono CTCSS o código DCS, saltar, no transmite, zona) y escribirla de vuelta, además de hasta 15 nombres de zona (`leerZonas`/`escribirZonas`, bloque "WXZN" del firmware). Un botón "Importar canales (.json)" arma la lista desde un archivo con zonas y canales en MHz, sin tocar la radio hasta apretar "Escribir". Usa el protocolo "enlace con el sitio" documentado en `docs/HARDWARE.md` del firmware (`uv32.js`, con sus propias pruebas en `pruebas/uv32.test.js`). No admite todavía el tono de recepción independiente del de transmisión (función nueva del firmware 9.0): los canales que lo usen, al releerlos, van a quedar con el mismo tono para los dos lados.
- **Arreglo**: la frecuencia y el corrimiento de un canal del UV-32, al escribirlos a mano en la ficha, se guardaban multiplicados por 10 de más (confundía MHz × 1 000 000 con el paso real del firmware, que es MHz × 100 000) — una radio real habría quedado sintonizada en una frecuencia diez veces más alta que la escrita. No llegó a probarse con una radio real todavía, así que no afectó a nadie.
- **Nuevo**: al entrar (o con "Cambiar de radio", arriba a la derecha) MiHandy pregunta con qué radio se va a trabajar, DM-32UV o Baofeng UV-32, y recién ahí muestra el menú de esa radio nada más — se recuerda la elección (`localStorage`) para la próxima vez. Antes convivían los dos menúes y los botones de arriba ("Leer de la radio", "Escribir en la radio") eran siempre los del DM-32UV, así que en la sección del UV-32 daban "la radio contestó algo inesperado" al apretarlos, porque usan otro protocolo por el mismo cable.
- **Arreglo**: la sección "Baofeng UV-32" no llegaba a abrir nunca — se rompía apenas se entraba, antes de dibujar nada, porque la lista de filas de la tabla de canales se armaba ya unida en un solo texto y después se le pedía unirla de nuevo (`filas.join is not a function`). Por eso, al agregar la pregunta "¿con qué radio...?" de arriba, elegir cualquiera de las dos opciones no hacía nada visible. Encontrado armando un navegador de mentira que simula los clics sin un navegador real, y confirmado arreglado con la misma prueba.
- **Nuevo**: dentro de "Baofeng UV-32", una segunda pantalla "Firmware a medida" para elegir, antes de compilar, las banderas propias del firmware WaveX: Juegos, Buscapersonas POCSAG, CB australiana, y dos nuevas agregadas a propósito — "Ancho" (transmitir también en 136–174/220–260/400–520 MHz, no solo en banda de aficionado, para frecuencias comerciales o civiles como las de CEPA o LUJAN) y "Bloqueado" (radio solo para escuchar). Arma el comando para `src/build.sh`; no compila desde el navegador.
- **Arreglo**: `version()` del enlace con el UV-32 leía un byte de menos de la respuesta al comando "V" (el firmware manda 2 bytes de repuesto al final, no 1). Ese byte sin leer quedaba en la cola y se corría a la cuenta del próximo comando: "Conectar por el cable" (que solo manda H y V) no lo sufría, pero "Leer canales del handy" (que manda H, V y después R, todo en la misma conexión) sí, con "Error al leer: 6". Encontrado con una radio real; agregada una prueba que repite exactamente esa secuencia (`pruebas/uv32.test.js`) para que no vuelva a pasar desapercibido.
- **Arreglo**: escribir la lista de canales o los nombres de zona en el UV-32 podía fallar con "La radio contestó que no: esa dirección no se puede tocar". Pasaba porque la lista no empieza justo al principio de una página de memoria de 256 bytes (tiene una cabecera de 16 bytes antes), y el envío cortaba los datos en trozos de 256 bytes contados desde ahí, en vez de contados desde el borde real de cada página — el firmware no deja que un envío cruce ese borde. Encontrado con una radio real al escribir 64 canales; agregado el corte correcto (`escribirBytes`) y una prueba que lo exige en la radio simulada.
- **Nuevo**: dentro de "Baofeng UV-32", una tercera pantalla "Ajustes" — lo mismo que Settings en el propio handy (brillo, mi ubicación fija, teclado al apagar, chip 4819/Auto, nivel de micrófono, sonido, beep, DCS invertido, unidades métricas, DTMF sin recibir, nombre de canal en letra grande, GPS por DTMF, ID MDC y qué zonas quedan afuera de "Todos los canales"), pero visto y cambiado desde la PC. Hizo falta un cambio de firmware: el cable antes solo podía leer esa página (no escribirla); ahora un comando nuevo escribe una sola palabra de 16 bits por vez, llamando a la misma función que usa el handy al cambiar algo a mano (`of_put`), así que nunca toca canales, zonas ni el programa. Solo manda al cable lo que realmente cambiaste. Probado de punta a punta (leer, editar y escribir) con una radio simulada por software, ya que no hay forma de probar un cambio de firmware sin pasar primero por acá.

## 0.26.0 (27/12/2026)

- **Nuevo**: "Instalar firmware" ahora graba también `opendmr_data.bin` (letras con tilde y voz digital), con un paso 1b para elegirlo — antes solo escribía el programa (`opendmr.bin`), y las letras con tilde quedaban como "?" hasta grabar con `tools/debug/fw_update.py` por terminal. El archivo de datos es opcional: sin él, igual que antes, pero ahora el CPS avisa que falta.

## 0.25.4 (27/12/2026)

- **Arreglo**: el mismo problema del "port is already open" del paso 2 de "Instalar firmware" también estaba en "Instalar firmware" paso 3 (grabar) — cambia de velocidad y no cerraba esa conexión nueva, así que después de instalar un firmware, cualquier otra operación por el cable (instalar un idioma, leer la radio) se encontraba el puerto atascado.

## 0.25.3 (27/12/2026)

- **Aclaración**: en "Instalar firmware", el paso 3 avisa ahora que hay que apagar y prender la radio normal después del paso 2 (que la deja esperando el cargador del chip, no el firmware), antes de escribir.

## 0.25.2 (27/12/2026)

- **Arreglo**: después de "Verificar compatibilidad", "Escribir en la radio" fallaba con "The port is already open" — el paso 2 cambia de velocidad a mitad de camino (abre el puerto de nuevo, más rápido) pero nunca cerraba esa conexión nueva, así que el puerto seguía realmente abierto aunque la pantalla no lo mostrara.

## 0.25.1 (27/12/2026)

- **Arreglo**: "Instalar firmware" nunca registraba el archivo elegido ("Todavía no elegiste el archivo." quedaba siempre, con un error en la consola) — se vaciaba el selector antes de terminar de leer el archivo, así que al leer su nombre ya estaba vacío.

## 0.25.0 (27/12/2026)

- **P25 nuevo**: clave ADP (para escuchar voz cifrada con ALGID 0xAA), ID de unidad propio y WACN (como dato de identidad) en "General", y una lista "Solo Rx (P25)" de hasta 8 TG/ID que bloquean la transmisión sin dejar de escucharlos. Necesita el firmware nuevo (con los mismos cuatro campos agregados del lado de la radio).
- **Arreglo**: al cargar la clave ADP, escribir uno de los dos campos (ID de la clave o la clave en hex) borraba el otro si todavía no se había guardado nada antes, porque miraba el valor ya guardado en vez del que estaba recién tipeado en pantalla.

## 0.24.6 (26/12/2026)

- **Dato corregido en el catálogo de satélites**: la ISS tenía cargada su frecuencia de APRS como 437.825 MHz. La correcta (y la que usa el digipeater de la ISS desde 2017) es **145.825 MHz**. Si ya la habías agregado antes, tu radio no cambia sola: hay que borrarla y volver a agregarla desde el catálogo, o corregirla a mano en la fila de «Satélites».

## 0.24.5 (25/12/2026)

- **Causa real encontrada** (no era timing): la propia radio protege ciertos bloques contra el cable — el PIN de bloqueo, el Gateway/modo de APRS y otras opciones, la calibración de frecuencia, y las rutas de APRS por canal. Cuando el CPS graba un sector que los toca, la radio los vuelve a dejar como estaban, sin avisar. Por eso «la verificación no coincide» se repetía siempre con el Gateway de APRS: no hay forma de cambiarlo por el cable, nunca la hubo. Ahora, antes de grabar, esto se saca de lo que se manda, y al terminar se avisa qué quedó afuera y que hace falta cambiarlo desde el menú de la radio. El resto de los cambios sí se graba.

## 0.24.4 (25/12/2026)

- La pausa y el reintento de 0.24.3 no alcanzaron: a un colega le seguía fallando «la verificación no coincide» con un cambio grande (fusionar 26 canales + gateway APRS). El mensaje ahora dice en qué dirección del archivo falló y qué se esperaba contra qué se leyó, para encontrar la causa real en vez de seguir probando a ciegas.

## 0.24.3 (25/12/2026)

- **Dos arreglos reales encontrados, probando un cambio grande (fusionar 26 canales en una zona + corregir el gateway de APRS) por primera vez**: 1) la radio guarda algunos ajustes en el flash solo cuando se lo piden; la lectura que se hace antes de escribir no se lo pedía, y a veces eso hacía creer que «la radio cambió desde que la leíste» sin ser cierto. 2) grabar un sector del flash le lleva un rato más de lo que tarda en contestar «listo»; si la verificación posterior llegaba justo en ese momento, salía «la verificación no coincide» aunque el dato sí se hubiera grabado bien. Ahora se espera un poco después de cada sector, y si la verificación falla se reintenta una vez más antes de darla por mala.

## 0.24.2 (25/12/2026)

- **Arreglo real encontrado**: al abrir un archivo .opendmr editado (Ctrl+O) y apretar «Escribir en la radio», salía «Primero leé la radio», y leer la radio pisaba el archivo abierto con lo que hubiera en la radio en ese momento (volviendo a pedir lo mismo en un círculo sin salida). Ahora, al escribir un archivo abierto del disco, la app lee la radio en ese momento nomás para saber qué cambió — sin tocar lo que tenías abierto — y sigue como siempre (copia previa, solo los bytes distintos, comprobación).

## 0.24.1 (25/12/2026)

- **Arreglo real encontrado**: al elegir «Ocultar frecuencia» en una zona salía «el archivo tiene ese dato con otro tamaño». El número que usaba esta app para guardarlo ya estaba ocupado en algunas radios por una build de prueba vieja de OpenDMR (nunca llegó a fusionarse, pero quedó grabada en el flash de datos de esas radios, que no se borra al actualizar el firmware). Cambiado a un número que no choca.

## 0.24.0 (25/12/2026)

- **Ocultar frecuencia por canal y por zona**: hasta ahora era un ajuste único de toda la radio (Opciones → pantalla → Opc. pantalla → Ocultar frec., en el handy). Ahora cada **canal** y cada **zona** pueden quedar en «Como la radio/zona», «Mostrar» u «Ocultar»: el canal manda sobre la zona activa, y la zona sobre el ajuste general de la radio. El de zona solo se puede poner desde acá (las zonas no tienen pantalla propia en el firmware); el de canal se puede cambiar desde los dos lados.

## 0.23.0 (20/12/2026)

- **Bug real encontrado y arreglado**: a un colega le compiló con los tres juegos aunque no había tildado «Juegos». Pasaba en dos lugares: en el `Makefile` del firmware (al pasar `SNAKE=1`/`PACMAN=1`/`TETRIS=1` por la terminal, el intento del Makefile de apagarlos si «Juegos» está en 0 no tenía efecto: en `make`, lo que se pasa por la terminal manda sobre una asignación común dentro del archivo — necesitaba `override`) y en esta app (el comando generado mandaba esos tres tildados de fábrica aunque «Juegos» estuviera destildado). Los dos quedaron arreglados.
- **Firmware a medida**: los tildes de los módulos pasaron a ser interruptores de encendido/apagado, más claros. Snake, Pac-Man y Tetris se ven apagados (grises) mientras «Juegos» esté apagado; al prenderlo, si no tenías ninguno elegido, se prende Snake por defecto, y ya no se puede dejar los tres apagados con «Juegos» prendido (hay que elegir al menos uno, o apagar «Juegos»).
- Arreglé el texto cortado de los recuadros «Si ya tenés el compilador» / «Si no lo tenés»: se achicaban en vez de mostrar todo el comando.
- Rearmé «Firmware a medida» en tres columnas (en vez de una sola angosta), para aprovechar el ancho de la pantalla: entra todo (los 10 módulos, los 4 juegos y los dos recuadros de comando) sin hacer scroll a 1366×768. Verificado con una captura real del navegador a ese tamaño.
- Instalación más simple: en vez de bajar el repo entero, ahora hay un `.zip` listo para usar en cada versión de GitHub Releases, con un lanzador para Windows («Abrir MiHandy.cmd») y uno para Linux («abrir-mihandy.sh»), para no tener que buscar `index.html` entre todos los archivos.

## 0.22.0 (19/12/2026)

- **Firmware a medida**: sumé Pac-Man y Tetris a la sección de Juegos (junto a Snake, de la versión anterior). Los tres son de cero, no de ningún fork de terceros. Si tildás los tres juntos, no se puede combinar con ningún `DEBUG=` del firmware (son para desarrollo): si hace falta, sacá algún juego.

## 0.21.0 (19/12/2026)

- **Firmware a medida**: sumé GPS y Satélites a la lista de módulos que se pueden sacar o dejar (la versión anterior decía que quedaban fijos; ya no). Ahora los 10 módulos que no son DMR/FM/APRS se eligen desde esta pantalla.
- Nueva sección de **Juegos** (experimental, apagada de fábrica): tildando «Juegos» aparece el menú en el handy, y por ahora un juego para elegir, **Snake**. Pac-Man, Tetris y Doom van a sumarse acá mismo, cada uno con su propio tilde.

## 0.20.0 (19/12/2026)

- **Firmware a medida**: sumé P25 (fase 1), NXDN y YSF a la lista de módulos que se pueden sacar o dejar (antes eran siempre fijos). Quedan fijos: DMR, FM, APRS, GPS y Satélites.

## 0.19.0 (19/12/2026)

- Nueva sección **Instalar firmware**: verificá si el handy es compatible (lee las memorias por el cargador interno, sin escribir nada) y, si lo es, grabá un `opendmr.bin` directo desde MiHandy, sin pasar por la terminal. Si algún sector queda mal después de reintentar, no reinicia la radio.
- Nueva sección **Firmware a medida**: elegí qué módulos lleva el firmware que vas a compilar vos (M17, D-STAR, ACARS/VDL2/POCSAG, Tier III, Mapas) y te arma el comando `make` para copiar. Si todavía no tenés el compilador instalado, también te arma el comando con el script nuevo del repo del firmware (`tools/toolchain/instalar.sh`/`.ps1`) que lo instala solo.

## 0.18.0 (19/12/2026)

- Nueva sección **Atajos de teclado**: qué tecla (sola o con SK1/SK2, mantenida o no) hace cada acción, igual que Opciones → Teclado en el handy, pero sin tener que tocarlo desde la radio. Si una tecla ya la usaba otra acción de la misma pantalla, se la saca sola (como hace el firmware). Incluye el atajo nuevo «Canal nuevo directo».

## 0.17.0 (19/12/2026)

- Temas: 3 fondos de regalo para la imagen de inicio (de LU3EEW, del firmware Peperina Reloaded), con su vista previa; se usan con un clic, sin tener que buscar una foto propia.

## 0.16.0 (18/12/2026)

- Zonas: botón «Zona de datos» (ACARS 131.550 y VDL2 136.975, solo recepción).
- Zonas «T3 …» y «CAP …»: muestra cómo las lee el handy.
- Modos M17 y D-STAR marcados: no están en el firmware nuevo.
- Ayuda de las funciones nuevas.

## 0.15.1 (18/12/2026)

- Arreglo: «Instalar otro (archivo .json)» fallaba al abrir el cable (Windows y Linux). Ahora pide confirmar con un botón.
- El español incluido suma los textos nuevos del firmware (recibir datos, mensajes APRS, Tier III).

## 0.15.0 (16/12/2026)
- Menú agrupado por títulos: Programación, Comunicación, Mapas y Radio.

## Pruebas en el handy (16/12/2026)
- Comprobados en el equipo: escritura de mensajes y zonas de 80 canales. Después: «probé todos los menús y anda todo bien».

## 0.14.0 (16/12/2026)
- Idiomas: instalar el español (u otro archivo .json), ver y quitar.

## 0.13.0 (16/12/2026)
- IDs DMR de todo el mundo, con ciudad y país (formato «ODID» del firmware; ids_mundial.js: uso no comercial).

## 0.12.0 (16/12/2026)
- IDs DMR: lista por país desde radioid.net, grabada y verificada en el handy.

## 0.11.0 (16/12/2026)
- Mapas dentro de MiHandy: preparar zonas, traer las del handy y grabarlas con verificación.

## 0.10.0 (16/12/2026)
- Satélites: catálogo incluido para elegir cuáles cargar.

## 0.9.0 (16/12/2026)
- Mensajes predefinidos (y bandejas), Satélites (con actualización de órbitas) y Temas.

## 0.8.0 (16/12/2026)
- Zonas de 80 canales (antes 16): botón en Zonas; las planillas CSV grandes amplían solas.

## 0.7.0 (16/12/2026)
- Depuración: bajar los registros de fallas de la radio (solo lectura).

## 0.6.0 (16/12/2026)
- Importar y exportar planillas CSV (contactos, listas TG, canales y zonas).

## 0.5.0 (16/12/2026)
- «Escribir en la radio»: solo los cambios, con copia previa, verificación y reinicio.
- Escritura probada en un DM-32UV real (un byte, persiste tras reiniciar, y restaurado sin diferencias).
- Conocido: justo después de reiniciar, la primera lectura puede fallar; reintentar.

## 0.4.0 (16/12/2026)
- Imagen de inicio, Ajustes de radio y frecuencias que el escaneo saltea.

## 0.3.0 (16/12/2026)
- Secciones VFO, APRS y General (indicativo e ID DMR).

## 0.2.0 (16/12/2026)
- «Leer de la radio» por el cable (solo lee). Lectura probada con un DM-32UV real desde herramientas/leer_radio.py.

## 0.1.0 (16/12/2026) — primera versión de prueba
- Abrir y guardar archivos .opendmr sin tocar lo que no se edita.
- Editar canales, zonas, contactos y listas TG.
- No se conecta con la radio. Probada solo en Linux.
