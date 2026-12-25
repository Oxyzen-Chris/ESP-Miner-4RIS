param([string]$Ip='192.168.1.37',[int[]]$Values=@(16,8,24,32),[int]$SettleSec=180,[int]$MeasureSec=300)
$u="http://$Ip/api/system"
foreach($v in $Values){
  $en = if($v -eq 16){0}else{1}
  Invoke-RestMethod "$u" -Method Patch -Body (@{asicRegTune=$en;asicClkDelay=$v}|ConvertTo-Json) -ContentType 'application/json' | Out-Null
  try{Invoke-RestMethod "$u/restart" -Method Post | Out-Null}catch{}
  Start-Sleep 20; Start-Sleep $SettleSec
  $hr=@();$er=@();$f=@();$mv=@()
  $end=(Get-Date).AddSeconds($MeasureSec)
  while((Get-Date) -lt $end){
    try{$i=Invoke-RestMethod "$u/info" -TimeoutSec 8;$hr+=$i.hashRate;$er+=$i.errorPercentage;$f=$i.frequency;$mv=$i.coreVoltage}catch{}
    Start-Sleep 10
  }
  "{0} (0x{0:X}) reg={1} f={2} v={3} n={4} hr={5:N1} err={6:N3}" -f $v,$en,$f,$mv,$hr.Count,($hr|Measure-Object -Average).Average,($er|Measure-Object -Average).Average
}
Invoke-RestMethod "$u" -Method Patch -Body (@{asicRegTune=0;asicClkDelay=16}|ConvertTo-Json) -ContentType 'application/json' | Out-Null
try{Invoke-RestMethod "$u/restart" -Method Post | Out-Null}catch{}
