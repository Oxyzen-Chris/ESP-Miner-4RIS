param(
    [string]$Ip = '192.168.1.41',
    [int]$DurationMin = 120,
    [int]$IntervalS = 15,
    [double]$MaxTemp = 62,
    [double]$MaxVrTemp = 85,
    [double]$MaxPower = 25,
    [double]$MaxErr = 6,
    [double]$SafeFreq = 600,
    [int]$SafeVolt = 1070,
    [int]$TempTarget = 55,
    [string]$Out = "$PSScriptRoot\..\doc\autotune_$(Get-Date -Format yyyyMMdd_HHmm).csv"
)
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
$base = "http://$Ip/api/system"
function Patch($body) { Invoke-RestMethod $base -Method Patch -Body ($body | ConvertTo-Json) -ContentType 'application/json' -TimeoutSec 10 | Out-Null }

Patch @{ autofanspeed = 1; temptarget = $TempTarget; minFanSpeed = 25; autotune = $true }
"time,state,targetFreq,coreVoltage,hashRate,errPct,tuneErr,jth,temp,vrTemp,power,shares,rejected,fanPct,fanRpm" | Out-File $Out -Encoding ascii
$end = (Get-Date).AddMinutes($DurationMin)
$bad = 0
while ((Get-Date) -lt $end) {
    try {
        $i = Invoke-RestMethod "$base/info" -TimeoutSec 8
        "$(Get-Date -Format s),$($i.autotuneState),$($i.targetFrequency),$($i.coreVoltage),$($i.hashRate),$($i.errorPercentage),$($i.autotuneErrorPct),$($i.autotuneJth),$($i.temp),$($i.vrTemp),$($i.power),$($i.sharesAccepted),$($i.sharesRejected),$($i.fanspeed),$($i.fanrpm)" | Out-File $Out -Append -Encoding ascii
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

