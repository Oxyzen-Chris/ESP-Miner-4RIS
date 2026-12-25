param(
    [string]$Ip = '192.168.1.41',
    [string]$Bin = "$PSScriptRoot\..\build\esp-miner.bin",
    [string]$ExpectedVersion = (Get-Content "$PSScriptRoot\..\version.txt" -TotalCount 1).Trim(),
    [int]$BootTimeoutS = 120
)
$ErrorActionPreference = 'Stop'
$base = "http://$Ip"
$Bin = (Resolve-Path $Bin).Path

function Get-Info { Invoke-RestMethod "$base/api/system/info" -TimeoutSec 8 }

$before = Get-Info
"Avant : version=$($before.version) hashRate=$([int]$before.hashRate) shares=$($before.sharesAccepted)/$($before.sharesRejected)"
"Envoi de $Bin ($([int]((Get-Item $Bin).Length/1KB)) Ko)..."

Invoke-WebRequest "$base/api/system/OTA" -Method Post -InFile $Bin `
    -ContentType 'application/octet-stream' -TimeoutSec 300 -UseBasicParsing | Out-Null
"Upload OK, redémarrage en cours..."

$deadline = (Get-Date).AddSeconds($BootTimeoutS)
Start-Sleep -Seconds 10
do {
    Start-Sleep -Seconds 3
    try { $after = Get-Info } catch { $after = $null }
} while (-not $after -and (Get-Date) -lt $deadline)

if (-not $after) { throw "Le Bitaxe ne répond plus après $BootTimeoutS s" }
"Après : version=$($after.version) hashRate=$([int]$after.hashRate) uptime=$($after.uptimeSeconds)s"
if ($after.version -ne $ExpectedVersion) { throw "Version inattendue : $($after.version) (attendu $ExpectedVersion)" }
"Mise à jour validée."
