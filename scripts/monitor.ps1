param(
    [string]$Ip = '192.168.1.41',
    [int]$DurationMin = 60,
    [int]$IntervalS = 60,
    [string]$Out = "$PSScriptRoot\..\doc\monitoring_$(Get-Date -Format yyyyMMdd_HHmm).csv"
)
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
$end = (Get-Date).AddMinutes($DurationMin)
"time,version,hashRate,expectedHashrate,errorPercentage,sharesAccepted,sharesRejected,uptimeSeconds,freeHeap,temp,wifiRSSI,responseTime" | Out-File $Out -Encoding ascii
while ((Get-Date) -lt $end) {
    try {
        $i = Invoke-RestMethod "http://$Ip/api/system/info" -TimeoutSec 8
        $row = @((Get-Date -Format s), $i.version, $i.hashRate, $i.expectedHashrate, $i.errorPercentage, $i.sharesAccepted, $i.sharesRejected, $i.uptimeSeconds, $i.freeHeap, $i.temp, $i.wifiRSSI, $i.responseTime) -join ','
    } catch {
        $row = "$(Get-Date -Format s),UNREACHABLE,,,,,,,,,,"
    }
    $row | Out-File $Out -Append -Encoding ascii
    Start-Sleep -Seconds $IntervalS
}
