# Instala el compilador (csky-gnu, de la Release oficial, si no estaba) y arma el firmware con las banderas que le
# des, para quien todavía no tiene el compilador instalado.
#   .\tools\toolchain\instalar.ps1                                          solo instala el compilador
#   .\tools\toolchain\instalar.ps1 M17=0 DSTAR=0 DATOS=1 TIER3=1 MAPAS=1    instala (si hace falta) y arma
$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path "$PSScriptRoot\..\..").Path
$toolchain = "$raiz\toolchain\csky-gnu-win64"
$url = 'https://github.com/va3bpf/OpenDMR/releases/download/toolchain-gcc-13.3.0/csky-gnu-win64.zip'

if (-not (Test-Path "$toolchain\bin\csky-elfabiv2-gcc.exe")) {
    Write-Host 'Bajando el compilador (unos 300 MB, una sola vez)...'
    $zip = Join-Path $env:TEMP 'csky-gnu-win64.zip'
    Invoke-WebRequest -Uri $url -OutFile $zip
    New-Item -ItemType Directory -Force -Path "$raiz\toolchain" | Out-Null
    Expand-Archive -Path $zip -DestinationPath "$raiz\toolchain" -Force
    Remove-Item $zip
    Write-Host "Compilador listo en $toolchain"
}

if (-not (Get-Command make -ErrorAction SilentlyContinue)) {
    Write-Host "Falta 'make': instalá MSYS2 (https://www.msys2.org) y en su terminal corré: pacman -S make"
    exit 1
}

if ($args.Count -eq 0) {
    Write-Host 'Compilador instalado. Para armar el firmware: .\tools\toolchain\instalar.ps1 M17=0 DSTAR=0 DATOS=1 TIER3=1 MAPAS=1'
    exit 0
}

$env:PATH = "$toolchain\bin;$env:PATH"
Set-Location "$raiz\src"
make clean
make $args
Write-Host ''
Write-Host "Listo: $raiz\src\build\opendmr.bin"
