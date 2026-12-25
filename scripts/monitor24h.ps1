param(
    [string]$Ip = '192.168.1.41',
    [int]$DurationMin = 1440,
    [int]$IntervalS = 60,
    [double]$MaxTemp = 62,
    [double]$MaxVrTemp = 85,
    [double]$MaxPower = 25,
    [double]$MaxErr = 6,
    [double]$SafeFreq = 600,
    [int]$SafeVolt = 1070,
    [string]$Out = "$PSScriptRoot\..\doc\monitoring24h_$(Get-Date -Format yyyyMMdd_HHmm).csv"
)
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
$base = "http://$Ip/api/system"
function Patch($body) { Invoke-RestMethod $base -Method Patch -Body ($body | ConvertTo-Json) -ContentType 'application/json' -TimeoutSec 10 | Out-Null }

"time,version,uptime,pool,fallback,poolDiff,freq,volt,hashRate,hashRate1h,errPct,shares,rejected,temp,vrTemp,power,fanPct,fanRpm,autotuneState,heap,rssi,respMs" | Out-File $Out -Encoding ascii
$end = (Get-Date).AddMinutes($DurationMin)
$bad = 0
$lastUp = 0
while ((Get-Date) -lt $end) {
    try {
        $i = Invoke-RestMethod "$base/info" -TimeoutSec 8
        if ($i.uptimeSeconds -lt $lastUp) { "$(Get-Date -Format s) EVENT: reboot (uptime $($i.uptimeSeconds)s)" | Out-File $Out -Append -Encoding ascii }
        $lastUp = $i.uptimeSeconds
        "$(Get-Date -Format s),$($i.version),$($i.uptimeSeconds),$($i.stratumURL),$($i.isUsingFallbackStratum),$($i.poolDifficulty),$($i.frequency),$($i.coreVoltage),$($i.hashRate),$($i.hashRate_1h),$($i.errorPercentage),$($i.sharesAccepted),$($i.sharesRejected),$($i.temp),$($i.vrTemp),$($i.power),$($i.fanspeed),$($i.fanrpm),$($i.autotuneState),$($i.freeHeap),$($i.wifiRSSI),$($i.responseTime)" | Out-File $Out -Append -Encoding ascii
        $why = $null
        if ($i.temp -ge $MaxTemp) { $why = "temp $($i.temp)" }
        elseif ($i.vrTemp -ge $MaxVrTemp) { $why = "vrTemp $($i.vrTemp)" }
        elseif ($i.power -ge $MaxPower) { $why = "power $($i.power)" }
        elseif ($i.errorPercentage -ge $MaxErr) { $bad++; if ($bad -ge 6) { $why = "err $($i.errorPercentage)% sustained" } } else { $bad = 0 }
        if ($why) {
            "$(Get-Date -Format s) SAFETY STOP: $why" | Out-File $Out -Append -Encoding ascii
            Patch @{ autotune = $false; autofanspeed = 0; manualFanSpeed = 100; frequency = $SafeFreq; coreVoltage = $SafeVolt }
            break
        }
    } catch { "$(Get-Date -Format s),UNREACHABLE" | Out-File $Out -Append -Encoding ascii }
    Start-Sleep -Seconds $IntervalS
}
