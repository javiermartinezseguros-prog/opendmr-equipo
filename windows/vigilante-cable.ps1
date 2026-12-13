# Corre escondido mientras la VM esta encendida. Cuando el menu de la VM (opcion 9) deja un pedido
# en compartida\herramientas\pedido-cable.txt, lleva el cable a la VM y escribe la respuesta.
$VB = "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe"
$D  = Join-Path $PSScriptRoot "..\compartida\herramientas"
$pedido = Join-Path $D "pedido-cable.txt"
$resp   = Join-Path $D "respuesta-cable.txt"
$script = Join-Path $PSScriptRoot "llevar-cable.ps1"
while ($true) {
    $e = (& $VB showvminfo DM32UV-Linux --machinereadable 2>$null | Select-String '^VMState=')
    if (-not $e -or $e.ToString() -notmatch "running") { break }
    if (Test-Path $pedido) {
        Remove-Item $pedido -Force -ErrorAction SilentlyContinue
        $out = (& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $script) -join "`n"
        Set-Content -Path $resp -Value $out -Encoding UTF8
    }
    Start-Sleep -Seconds 1
}
