param(
    [string]$Ip = '192.168.1.41',
    [int]$DurationMin = 60,
    [string]$Out = "$PSScriptRoot\..\doc\wslog_$(Get-Date -Format yyyyMMdd_HHmm).log",
    [string]$Filter = 'Diag:|Job timing|Clean job|autotune|Nonce verification|mining.submit|result accepted|rejected|reconnecting|OVERHEAT| E \('
)
$end = (Get-Date).AddMinutes($DurationMin)
$ansi = [regex]'\x1b\[[0-9;]*m'
while ((Get-Date) -lt $end) {
    $ws = [System.Net.WebSockets.ClientWebSocket]::new()
    $buf = New-Object byte[] 8192
    try {
        $ws.ConnectAsync([Uri]"ws://$Ip/api/ws", [Threading.CancellationToken]::None).Wait(10000) | Out-Null
        "$(Get-Date -Format s) [ws] connecte" | Out-File $Out -Append -Encoding utf8
        while ($ws.State -eq 'Open' -and (Get-Date) -lt $end) {
            $cts = [Threading.CancellationTokenSource]::new(5000)
            $sb = [Text.StringBuilder]::new()
            try {
                do {
                    $r = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $cts.Token).GetAwaiter().GetResult()
                    [void]$sb.Append([Text.Encoding]::UTF8.GetString($buf, 0, $r.Count))
                } while (-not $r.EndOfMessage)
            } catch { if ($ws.State -ne 'Open') { break } else { continue } }
            foreach ($line in ($sb.ToString() -split "`r?`n")) {
                $l = $ansi.Replace($line, '')
                if ($l -match $Filter) { "$(Get-Date -Format s) $l" | Out-File $Out -Append -Encoding utf8 }
            }
        }
    } catch {
        "$(Get-Date -Format s) [ws] erreur: $($_.Exception.Message)" | Out-File $Out -Append -Encoding utf8
    } finally { $ws.Dispose() }
    if ((Get-Date) -lt $end) { Start-Sleep -Seconds 5 }
}
