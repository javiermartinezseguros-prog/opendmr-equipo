#!/bin/bash
# Instala el compilador (csky-gnu, de la Release oficial, si no estaba) y arma el firmware con las banderas que le
# des, para quien todavía no tiene el compilador instalado.
#   tools/toolchain/instalar.sh                                     solo instala el compilador
#   tools/toolchain/instalar.sh M17=0 DSTAR=0 DATOS=1 TIER3=1 MAPAS=1   instala (si hace falta) y arma
set -e
URL='https://github.com/va3bpf/OpenDMR/releases/download/toolchain-gcc-13.3.0/csky-gnu-linux-x86_64.tar.xz'
AQUI="$(cd "$(dirname "$0")/../.." && pwd)"  # la raíz del repo

if [ ! -x "$HOME/csky-gnu/bin/csky-elfabiv2-gcc" ]; then
    echo "Bajando el compilador (unos 300 MB, una sola vez)..."
    T="$(mktemp -d)"
    curl -fL -o "$T/csky-gnu-linux.tar.xz" "$URL"
    tar xf "$T/csky-gnu-linux.tar.xz" -C "$HOME"
    [ -d "$HOME/csky-gnu-linux-x86_64" ] && mv "$HOME/csky-gnu-linux-x86_64" "$HOME/csky-gnu"
    rm -rf "$T"
    echo "Compilador listo en ~/csky-gnu"
fi

if [ "$#" -eq 0 ]; then
    echo "Compilador instalado. Para armar el firmware: $0 M17=0 DSTAR=0 DATOS=1 TIER3=1 MAPAS=1"
    exit 0
fi

export PATH="$HOME/csky-gnu/bin:$PATH"
cd "$AQUI/src"
make clean
make "$@"
echo
echo "Listo: $AQUI/src/build/opendmr.bin"
