# Lleva el cable Prolific (067B:2303) a la maquina virtual DM32UV-Linux.
# Devuelve texto con lo que paso. Lo usan 5-Llevar-cable-a-la-VM.bat y vigilante-cable.ps1
$VB = "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe"
$VM = "DM32UV-Linux"

function Obtener-Cable {
    $txt = (& $VB list usbhost) -join "`n"
    foreach ($bloque in ($txt -split "(?m)^\s*$")) {
        if ($bloque -match "VendorId:\s+0x067b" -and $bloque -match "ProductId:\s+0x2303") {
            $u = [regex]::Match($bloque, "UUID:\s+(\S+)").Groups[1].Value
            $e = [regex]::Match($bloque, "Current State:\s+(\S+)").Groups[1].Value
            return @{ Uuid = $u; Estado = $e }
        }
    }
    return $null
}

function Cable-En-La-VM {
    ((& $VB showvminfo $VM) -join "`n") -match "(?s)Currently attached USB devices:.*?067b"
}

$estado = (& $VB showvminfo $VM --machinereadable | Select-String '^VMState=').ToString()
if ($estado -notmatch "running") { "La maquina virtual no esta encendida (usa 1-Encender-VM.bat)."; exit 1 }

$c = Obtener-Cable
if (-not $c) { "Windows no ve el cable. Enchufalo al USB de la PC (si ya esta, sacalo 10 segundos y volve a ponerlo a poner)."; exit 2 }
if (Cable-En-La-VM) { "OK: el cable ya esta dentro de la maquina virtual."; exit 0 }

for ($i = 1; $i -le 5; $i++) {
    $c = Obtener-Cable
    $r = (& $VB controlvm $VM usbattach $c.Uuid 2>&1) -join " "
    Start-Sleep -Seconds 3
    if (Cable-En-La-VM) { "OK: el cable quedo dentro de la maquina virtual."; exit 0 }
    Start-Sleep -Seconds 2
}
"No se pudo desde Windows: VirtualBox tiene el cable 'trabado' (estado: $($c.Estado)). Sacalo del USB de la PC, espera 10 segundos, volve a ponerlo a enchufar y proba de nuevo esta opcion."
exit 3
