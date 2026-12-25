# Suivi reprenable : mesure une fois par minute, compte les echantillons deja ecrits dans le CSV
# et s'arrete quand l'objectif est atteint. Le temps ou le PC est eteint n'est pas compte.
param(
    [Parameter(Mandatory)][string]$Name,
    [Parameter(Mandatory)][string]$Ip,
    [int]$TargetSamples = 120,
    [int]$IntervalS = 60,
    [switch]$Safety,
    [string]$Out,
    [double]$MaxTemp = 62,
    [double]$MaxVrTemp = 85,
    [double]$MaxPower = 25,
    [double]$MaxErr = 6,
    [double]$SafeFreq = 600,
    [int]$SafeVolt = 1070
)
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
$doc = (Resolve-Path "$PSScriptRoot\..\doc").Path
if (-not $Out) { $Out = "$doc\monitoring_$Name.csv" }
$done = "$doc\monitoring_$Name.done"
if (Test-Path $done) { exit 0 }

$mutex = [Threading.Mutex]::new($false, "Local\Argos_mon_$Name")
if (-not $mutex.WaitOne(0)) { exit 0 }

$header = "time,version,uptime,pool,fallback,poolDiff,freq,volt,hashRate,hashRate1h,errPct,shares,rejected,temp,vrTemp,power,fanPct,fanRpm,autotuneState,heap,rssi,respMs"
if (-not (Test-Path $Out)) { $header | Out-File $Out -Encoding ascii }
function Count-Samples { @(Get-Content $Out | Select-Object -Skip 1 | Where-Object { $_ -match '^\d{4}-\d\d-\d\dT[\d:]+,' }).Count }
function Patch($body) { Invoke-RestMethod "http://$Ip/api/system" -Method Patch -Body ($body | ConvertTo-Json) -ContentType 'application/json' -TimeoutSec 10 | Out-Null }
function Log($m) { "$(Get-Date -Format s) $m" | Out-File $Out -Append -Encoding ascii }

$n = Count-Samples
if ($n -gt 0) { Log "EVENT: reprise du suivi ($n/$TargetSamples echantillons deja faits)" }

# Journal websocket pour la duree restante, une seule instance
$remainMin = [int][Math]::Ceiling(($TargetSamples - $n) * $IntervalS / 60.0) + 2
$wsRunning = Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'ws_logger' -and $_.CommandLine -match [regex]::Escape($Ip) }
if (-not $wsRunning) {
    Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',"$PSScriptRoot\ws_logger.ps1",'-Ip',$Ip,'-DurationMin',$remainMin,'-Out',"$doc\wslog_$Name.log"
}

$bad = 0; $lastUp = [double]::MaxValue; $stopped = $false
while ((Count-Samples) -lt $TargetSamples) {
    try {
        $i = Invoke-RestMethod "http://$Ip/api/system/info" -TimeoutSec 8
        if ($i.uptimeSeconds -lt $lastUp -and $lastUp -ne [double]::MaxValue) { Log "EVENT: redemarrage du materiel (uptime $($i.uptimeSeconds)s)" }
        $lastUp = $i.uptimeSeconds
        "$(Get-Date -Format s),$($i.version),$($i.uptimeSeconds),$($i.stratumURL),$($i.isUsingFallbackStratum),$($i.poolDifficulty),$($i.frequency),$($i.coreVoltage),$($i.hashRate),$($i.hashRate_1h),$($i.errorPercentage),$($i.sharesAccepted),$($i.sharesRejected),$($i.temp),$($i.vrTemp),$($i.power),$($i.fanspeed),$($i.fanrpm),$($i.autotuneState),$($i.freeHeap),$($i.wifiRSSI),$($i.responseTime)" | Out-File $Out -Append -Encoding ascii
        $why = $null
        if ($i.temp -ge $MaxTemp) { $why = "temp $($i.temp)" }
        elseif ($i.vrTemp -ge $MaxVrTemp) { $why = "vrTemp $($i.vrTemp)" }
        elseif ($i.power -ge $MaxPower) { $why = "power $($i.power)" }
        elseif ($i.errorPercentage -ge $MaxErr) { $bad++; if ($bad -ge 6) { $why = "err $($i.errorPercentage)% sustained" } } else { $bad = 0 }
        if ($why) {
            if ($Safety -and -not $stopped) {
                Log "SAFETY STOP: $why"
                Patch @{ autotune = $false; autofanspeed = 0; manualFanSpeed = 100; frequency = $SafeFreq; coreVoltage = $SafeVolt }
                $stopped = $true
            } elseif (-not $Safety) { Log "WARN (observation seule): $why" }
        }
    } catch { "$(Get-Date -Format s),UNREACHABLE" | Out-File $Out -Append -Encoding ascii }
    Start-Sleep -Seconds $IntervalS
}
Log "EVENT: suivi termine ($TargetSamples echantillons)"
try { & "$PSScriptRoot\make_report.ps1" -Csv $Out -Name $Name | Out-Null } catch { }
'done' | Out-File $done -Encoding ascii
Unregister-ScheduledTask -TaskName "Argos-Monitor-$Name" -Confirm:$false -ErrorAction SilentlyContinue
