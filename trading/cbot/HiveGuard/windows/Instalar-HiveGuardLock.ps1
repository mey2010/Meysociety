# Instala HiveGuardLock como tarea programada: arranca sola, oculta, cada vez que inicias sesión en Windows.
# Uso (PowerShell, en esta carpeta):
#   powershell -ExecutionPolicy Bypass -File .\Instalar-HiveGuardLock.ps1               # solo bloqueo
#   powershell -ExecutionPolicy Bypass -File .\Instalar-HiveGuardLock.ps1 -RequireGuard # y exige HiveGuard
# Desinstalar:  Unregister-ScheduledTask -TaskName HiveGuardLock -Confirm:$false
param([switch]$RequireGuard, [int]$GraceMinutes = 3)

$script = Join-Path $PSScriptRoot 'HiveGuardLock.ps1'
if (-not (Test-Path $script)) { throw "No encuentro $script" }
$taskArgs = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`" -GraceMinutes $GraceMinutes"
if ($RequireGuard) { $taskArgs += ' -RequireGuard' }

$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $taskArgs
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 99 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName 'HiveGuardLock' -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName 'HiveGuardLock'
Write-Host "HiveGuardLock instalado y en marcha (RequireGuard: $RequireGuard)."
