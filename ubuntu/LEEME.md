# Handy DM-32UV en Ubuntu (sin máquina virtual)

Para cargar el firmware, hacer copias y revisar el handy. Pensado para Ubuntu y derivados, como Linux Mint.
**Cargar firmware es bajo tu responsabilidad.** Lo más fácil es bajar `Kit-Ubuntu.zip` desde «Releases».

1. Copiá la carpeta a tu computadora (no la uses desde un pendrive) y abrí una terminal ahí.
2. Una sola vez: `bash preparar-ubuntu.sh` (pide tu clave). Después cerrá sesión y volvé a entrar.
3. `bash handy.sh`
4. En este orden: **1** comprobar el cable, **2** revisar compatibilidad (solo lee), **3** copia completa (solo lee).
   Recién con la copia guardada aparte, **4** instalar el firmware.

Las copias incluyen la calibración de tu radio: guardalas y no las compartas.
La primera vez que abrís el CPS (opción 5) se baja el oficial de OpenDMR y se le agrega la pestaña Mapas; necesita internet.
