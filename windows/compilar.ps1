# Compila sin sh: toma los comandos de "make -n" y ejecuta los del compilador uno por uno.
param([switch]$Todo)
$ErrorActionPreference = "Stop"
$tc = "C:\OpenDMR-propio\toolchain\csky-gnu-win64\bin"
$make = (Get-ChildItem C:\OpenDMR-propio\toolchain\make -Recurse -Filter make.exe | Select-Object -First 1).FullName
$env:PATH = "$tc;$env:PATH"
$src = "C:\OpenDMR-propio\fuente\src"
Set-Location $src
$extra = @(); if ($Todo) { $extra = @("-B") }
$lineas = cmd /c "`"$make`" -n $($extra -join ' ') build/opendmr.elf 2>nul"
$texto = ($lineas -join "`n") -replace '\\\n\s*', ' '
$cmds = $texto -split "`n" | Where-Object { $_ -match '^csky-elfabiv2-gcc ' }
"comandos: $($cmds.Count)"
function Invoke-Paso([string]$exe, [string]$argumentos) {
    $p = New-Object Diagnostics.ProcessStartInfo
    $p.FileName = "$tc\$exe.exe"; $p.Arguments = $argumentos; $p.WorkingDirectory = $src
    $p.UseShellExecute = $false; $p.RedirectStandardError = $true
    $x = [Diagnostics.Process]::Start($p)
    $err = $x.StandardError.ReadToEnd(); $x.WaitForExit()
    if ($err) { $err }
    if ($x.ExitCode) { throw "fallo: $exe $argumentos" }
}
foreach ($c in $cmds) {
    $a = $c.Substring($c.IndexOf(' ') + 1)
    $a = [regex]::Replace($a, "'([^']*)'", { param($m) '"' + $m.Groups[1].Value.Replace('"', '\"') + '"' })
    $o = [regex]::Match($a, '-o (\S+)').Groups[1].Value
    if ($o) { New-Item -ItemType Directory -Force (Split-Path $o) | Out-Null }
    Invoke-Paso "csky-elfabiv2-gcc" $a
}
Invoke-Paso "csky-elfabiv2-objcopy" "-O binary build/opendmr.elf build/opendmr.bin"
$cpu = (& "$tc\csky-elfabiv2-readelf.exe" -A build/opendmr.elf | Select-String 'Tag_CSKY_CPU_NAME').Line
if ($cpu -notmatch 'ck803s') { throw "CPU equivocada: $cpu" }
& "$tc\csky-elfabiv2-size.exe" build/opendmr.elf
"binario: $((Get-Item build\opendmr.bin).Length) bytes"
