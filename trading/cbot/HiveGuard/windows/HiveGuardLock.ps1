# HiveGuardLock: cierra cTrader en Windows mientras HiveGuard te tenga bloqueado.
# Lee Documentos\HiveGuard\lock.txt (lo escribe el cBot HiveGuard) y, mientras el bloqueo
# siga vigente, cierra cTrader cada vez que lo abras y te dice por qué.
# Con -RequireGuard, además, cierra cTrader si pasan -GraceMinutes minutos abierto sin que
# HiveGuard esté corriendo (sin latido en heartbeat.txt): no se opera sin el guardián.
# Cerrar cTrader NO cierra posiciones: las posiciones viven en el servidor del bróker.
param(
    [switch]$RequireGuard,
    [int]$GraceMinutes = 3,
    [int]$CheckSeconds = 3
)

$dir = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'HiveGuard'
$lockFile = Join-Path $dir 'lock.txt'
$hbFile = Join-Path $dir 'heartbeat.txt'
$shell = New-Object -ComObject WScript.Shell
$utc = [Globalization.DateTimeStyles]::AdjustToUniversal -bor [Globalization.DateTimeStyles]::AssumeUniversal
$inv = [Globalization.CultureInfo]::InvariantCulture

function Get-Lock {
    if (-not (Test-Path $lockFile)) { return $null }
    $lines = @(Get-Content -Path $lockFile -Encoding UTF8)
    if ($lines.Count -lt 1 -or [string]::IsNullOrWhiteSpace($lines[0])) { return $null }
    $reason = if ($lines.Count -ge 2) { $lines[1] } else { '' }
    if ($lines[0].Trim() -eq 'INDEFINIDO') {
        return @{ Until = 'que lo desbloquees a mano (frase de desbloqueo en HiveGuard)'; Reason = $reason }
    }
    try { $until = [DateTime]::Parse($lines[0].Trim(), $inv, $utc) } catch { return $null }
    if ($until -le [DateTime]::UtcNow) { return $null }
    return @{ Until = $until.ToLocalTime().ToString('dddd dd/MM HH:mm'); Reason = $reason }
}

function Get-CTrader { @(Get-Process | Where-Object { $_.ProcessName -match 'ctrader' }) }

function Get-HeartbeatAgeSeconds {
    if (-not (Test-Path $hbFile)) { return [double]::MaxValue }
    try {
        $t = [DateTime]::Parse((Get-Content -Path $hbFile -Raw).Trim(), $inv, $utc)
        return ([DateTime]::UtcNow - $t).TotalSeconds
    } catch { return [double]::MaxValue }
}

function Stop-CTrader($procs, $title, $text) {
    $procs | Stop-Process -Force -ErrorAction SilentlyContinue
    # 0x10 = icono de stop, 0x1000 = siempre encima; se cierra solo a los 15 s
    [void]$shell.Popup($text, 15, $title, 0x10 -bor 0x1000)
}

$seenSince = $null
while ($true) {
    $procs = Get-CTrader
    if ($procs.Count -eq 0) { $seenSince = $null }
    else {
        if ($null -eq $seenSince) { $seenSince = Get-Date }
        $lock = Get-Lock
        if ($null -ne $lock) {
            Stop-CTrader $procs 'HiveGuard: NO PUEDES OPERAR' ("Estás bloqueado hasta " + $lock.Until + ".`n`nMotivo: " + $lock.Reason + "`n`nEl plan de hoy se cumplió así. Cierra la plataforma y vuelve mañana con la cabeza fría.")
            $seenSince = $null
        }
        elseif ($RequireGuard -and ((Get-Date) - $seenSince).TotalMinutes -ge $GraceMinutes -and (Get-HeartbeatAgeSeconds) -gt 60) {
            Stop-CTrader $procs 'HiveGuard no está corriendo' ("cTrader lleva más de $GraceMinutes min abierto sin HiveGuard.`n`nAbre cTrader y arranca el cBot HiveGuard ANTES de operar.")
            $seenSince = $null
        }
    }
    Start-Sleep -Seconds $CheckSeconds
}
