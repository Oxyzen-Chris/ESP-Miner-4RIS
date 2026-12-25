# Rapport automatique de fin de suivi (piste 6, v3.1.10-4RIS).
# Usage : make_report.ps1 -Csv doc\monitoring_xxx.csv [-Name xxx] [-Out doc\rapport_xxx.md]
param(
    [Parameter(Mandatory)][string]$Csv,
    [string]$Name,
    [string]$Out
)
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
if (-not $Name) { $Name = [IO.Path]::GetFileNameWithoutExtension($Csv) }
if (-not $Out) { $Out = Join-Path (Split-Path $Csv) "rapport_$Name.md" }

$lines = Get-Content $Csv
$events = @($lines | Where-Object { $_ -match '^\d{4}-\d\d-\d\dT[\d:]+ (EVENT|SAFETY|WARN)' })
$unreach = @($lines | Where-Object { $_ -match ',UNREACHABLE' }).Count
$rows = @($lines | Where-Object { $_ -match '^\d{4}-\d\d-\d\dT[\d:]+,v' } | ConvertFrom-Csv -Header (($lines | Select-Object -First 1) -split ','))
if (-not $rows.Count) { "Aucune mesure exploitable dans $Csv" | Out-File $Out -Encoding utf8; exit 1 }

function Num($v) { $d = 0.0; if ([double]::TryParse("$v", [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$d)) { $d } else { $null } }
function Stat($prop) {
    $v = @($rows | ForEach-Object { Num $_.$prop } | Where-Object { $_ -ne $null })
    if (-not $v.Count) { return [pscustomobject]@{ Min = 0; Avg = 0; Max = 0 } }
    $m = $v | Measure-Object -Minimum -Maximum -Average
    [pscustomobject]@{ Min = $m.Minimum; Avg = $m.Average; Max = $m.Maximum }
}
$first = $rows[0]; $last = $rows[-1]
$hr = Stat 'hashRate'; $err = Stat 'errPct'; $temp = Stat 'temp'; $vr = Stat 'vrTemp'; $pw = Stat 'power'; $fan = Stat 'fanPct'
$freq = Stat 'freq'; $volt = Stat 'volt'; $resp = Stat 'respMs'
$jth = if ($hr.Avg -gt 0) { $pw.Avg / ($hr.Avg / 1000) } else { 0 }
$acc = (Num $last.shares) - (Num $first.shares)
$rej = (Num $last.rejected) - (Num $first.rejected)
$rejPct = if (($acc + $rej) -gt 0) { 100 * $rej / ($acc + $rej) } else { 0 }
$versions = ($rows | Select-Object -ExpandProperty version -Unique) -join ', '
$t0 = [datetime]$first.time; $t1 = [datetime]$last.time
$resets = @($events | Where-Object { $_ -match 'redemarrage' }).Count
$f2 = { param($x) '{0:N2}' -f $x }
$f0 = { param($x) '{0:N0}' -f $x }

$freqChanges = 0; $prev = $null
foreach ($r in $rows) { $k = "$($r.freq)/$($r.volt)"; if ($prev -and $k -ne $prev) { $freqChanges++ }; $prev = $k }

$md = New-Object Collections.Generic.List[string]
$md.Add("# Rapport de suivi : $Name")
$md.Add("")
$md.Add("Généré le $(Get-Date -Format 'dd/MM/yyyy HH:mm') à partir de ``$(Split-Path $Csv -Leaf)``.")
$md.Add("")
$md.Add("| Élément | Valeur |")
$md.Add("|---|---|")
$md.Add("| Firmware | $versions |")
$md.Add("| Période | $($t0.ToString('dd/MM HH:mm')) → $($t1.ToString('dd/MM HH:mm')) ($(& $f2 (($t1 - $t0).TotalHours)) h écoulées, $($rows.Count) mesures) |")
$md.Add("| Fréquence | $(& $f0 $freq.Min) → $(& $f0 $freq.Max) MHz (finale $($last.freq)) |")
$md.Add("| Tension cœur | $(& $f0 $volt.Min) → $(& $f0 $volt.Max) mV (finale $($last.volt)) |")
$md.Add("| Hashrate | moy. $(& $f0 $hr.Avg) GH/s (min $(& $f0 $hr.Min), max $(& $f0 $hr.Max)) |")
$md.Add("| Erreurs matérielles | moy. $(& $f2 $err.Avg) % (max $(& $f2 $err.Max) %) |")
$md.Add("| Température ASIC | moy. $(& $f2 $temp.Avg) °C (max $(& $f2 $temp.Max)) |")
$md.Add("| Température VR | moy. $(& $f2 $vr.Avg) °C (max $(& $f2 $vr.Max)) |")
$md.Add("| Puissance | moy. $(& $f2 $pw.Avg) W (max $(& $f2 $pw.Max)) |")
$md.Add("| Rendement | $(& $f2 $jth) J/TH |")
$md.Add("| Ventilateur | moy. $(& $f0 $fan.Avg) % (max $(& $f0 $fan.Max) %) |")
$md.Add("| Shares | $acc acceptées, $rej rejetées ($(& $f2 $rejPct) %) |")
$md.Add("| Ping pool | moy. $(& $f0 $resp.Avg) ms (max $(& $f0 $resp.Max)) |")
$md.Add("| Changements fréquence/tension | $freqChanges |")
$md.Add("| Redémarrages du matériel | $resets |")
$md.Add("| Mesures sans réponse | $unreach |")
$md.Add("")
$md.Add("## Événements")
$md.Add("")
if ($events.Count) { foreach ($e in $events) { $md.Add("- $e") } } else { $md.Add("Aucun événement (pas d'arrêt de sécurité, pas de redémarrage).") }
$md.Add("")
$safety = @($events | Where-Object { $_ -match 'SAFETY' }).Count
$verdict = if ($safety) { "ATTENTION : arrêt de sécurité déclenché." } elseif ($err.Avg -le 1.0 -and $rejPct -le 1.0) { "Stable : erreurs moyennes ≤ 1 % et rejets ≤ 1 %." } else { "À surveiller : erreurs moyennes $(& $f2 $err.Avg) %, rejets $(& $f2 $rejPct) %." }
$md.Add("**Conclusion automatique :** $verdict")
$md -join "`r`n" | Out-File $Out -Encoding utf8
Write-Output $Out
