param([string]$Ip='192.168.1.37',[int]$Minutes=60,[string]$Out='C:\Users\m20ncim\GiT\copilot\Argos\doc\clkdelay_1h.csv',[switch]$NoRestart)
$ci=[Globalization.CultureInfo]::InvariantCulture
$u="http://$Ip/api/system"
if(-not $NoRestart){
Invoke-RestMethod $u -Method Patch -Body '{"asicRegTune":1,"asicClkDelay":8}' -ContentType 'application/json' | Out-Null
try{Invoke-RestMethod "$u/restart" -Method Post | Out-Null}catch{}
Start-Sleep 30
}
"time,uptime,applied,freq,mv,hashRate,err,errAutotune,temp,vr,power" | Out-File $Out -Encoding ascii
$end=(Get-Date).AddMinutes($Minutes)
while((Get-Date) -lt $end){
  try{$i=Invoke-RestMethod "$u/info" -TimeoutSec 8
    $row=@((Get-Date -Format s),$i.uptimeSeconds,$i.asicClkDelayApplied,$i.frequency,$i.coreVoltage,$i.hashRate,$i.errorPercentage,$i.autotuneErrorPct,$i.temp,$i.vrTemp,$i.power) | % { if($_ -is [double]){$_.ToString('0.###',$ci)}else{"$_"} }
    ($row -join ',') | Out-File $Out -Append -Encoding ascii}catch{}
  Start-Sleep 15
}
