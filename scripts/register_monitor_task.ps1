# Enregistre une tache planifiee (utilisateur courant, sans droits admin) qui lance/reprend le suivi
# a l'ouverture de session puis toutes les 10 minutes (le mutex evite les doublons).
param(
    [Parameter(Mandatory)][string]$Name,
    [Parameter(Mandatory)][string]$Ip,
    [int]$TargetSamples = 120,
    [switch]$Safety,
    [string]$Out
)
$args2 = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSScriptRoot\monitor_resumable.ps1`" -Name $Name -Ip $Ip -TargetSamples $TargetSamples"
if ($Safety) { $args2 += ' -Safety' }
if ($Out) { $args2 += " -Out `"$Out`"" }
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $args2
$t1 = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 10)
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 30)
Register-ScheduledTask -TaskName "Argos-Monitor-$Name" -Action $action -Trigger @($t1,$t2) -Settings $set -Force | Out-Null
Start-ScheduledTask -TaskName "Argos-Monitor-$Name"
"Tache Argos-Monitor-$Name enregistree"
