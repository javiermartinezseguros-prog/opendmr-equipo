# Handy DM-32UV en una máquina virtual (VirtualBox, Ubuntu o Lubuntu)

Para quien usa Windows. **Cargar firmware es bajo tu responsabilidad.** Bajá `Kit-VM.zip` desde «Releases».

1. Instalá Ubuntu o Lubuntu en VirtualBox, con las Guest Additions.
2. Compartí con la máquina virtual la carpeta del kit llamada **`compartida`** (con ese nombre, montaje automático).
3. Dentro de la VM, una sola vez: `bash /media/sf_compartida/herramientas/preparar.sh` y reiniciá.
4. Pasá el cable USB a la VM y abrí el menú: `bash /media/sf_compartida/herramientas/menu.sh`
5. Primero cable, revisión y copia completa. Recién después, instalar el firmware.

Instructivo de la máquina virtual: `manual/Instalacion-y-maquina-virtual.pdf`. La primera vez que abrís el CPS (opción 5) se baja el oficial de OpenDMR y se le agrega la pestaña Mapas; necesita internet.
