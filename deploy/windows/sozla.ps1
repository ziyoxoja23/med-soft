# O'rnatuvchi (ornatuvchi.nsi) chaqiradi. Faqat lotin harflari: Windows PowerShell 5.1 boshqasini buzadi.
#   -Amal toxta   eski versiyani to'xtatadi
#   -Amal ornat   ma'lumotlar papkasi, avtomatik ishga tushish, tarmoq ruxsati; natijani -Natija fayliga yozadi
#   -Amal ochir   dasturni olib tashlaydi, bemorlar bazasi qoladi
param([Parameter(Mandatory)][ValidateSet('toxta', 'ornat', 'ochir')][string]$Amal, [string]$Natija)
$ErrorActionPreference = 'Stop'
$app = (Resolve-Path "$PSScriptRoot\..\..").Path
$node = Join-Path $app 'node.exe'
$base = Join-Path $env:ProgramData 'MedSoft'
$conf = Join-Path $base 'sozlama.env'
$task = 'Med Soft'

function Stop-MedSoft {
  if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) {
    Disable-ScheduledTask -TaskName $task | Out-Null
    Stop-ScheduledTask -TaskName $task
  }
  Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $node } | Stop-Process -Force
  for ($i = 0; $i -lt 20 -and (Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $node }); $i++) { Start-Sleep -Milliseconds 250 }
}
function Test-Busy([int]$Port) { [bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) }

try {
  Stop-MedSoft
  if ($Amal -eq 'toxta') { exit 0 }
  if ($Amal -eq 'ochir') {
    Unregister-ScheduledTask -TaskName $task -Confirm:$false -ErrorAction SilentlyContinue
    Remove-NetFirewallRule -Name 'MedSoft' -ErrorAction SilentlyContinue
    exit 0
  }

  # Bemorlar ma'lumoti: faqat Windows, administratorlar va dasturning o'zi ocha oladi
  New-Item -ItemType Directory -Force $base | Out-Null
  & icacls.exe $base /inheritance:r /grant '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-19:(OI)(CI)M' /Q | Out-Null
  if ($LASTEXITCODE) { throw "Papkaga ruxsat berilmadi: $base" }

  $password = ''
  if (-not (Test-Path $conf)) {
    $port = 80, 8080, 3000, 8090 | Where-Object { -not (Test-Busy $_) } | Select-Object -First 1
    if (-not $port) { throw "Bo'sh port topilmadi" }
    Set-Content $conf "PORT=$port" -Encoding ASCII
  }
  $lines = @(Get-Content $conf | Where-Object { $_ -notmatch '^ADMIN_PASSWORD=' })
  $port = [int](($lines | Where-Object { $_ -match '^PORT=' } | Select-Object -Last 1) -replace '\D')
  if (-not (Test-Path (Join-Path $base 'data\med-soft.db'))) {
    $letters = 'abcdefghjkmnpqrstuvwxyz23456789'; $bytes = New-Object byte[] 10
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $password = -join ($bytes | ForEach-Object { $letters[$_ % 31] })
    Set-Content $conf ($lines + "ADMIN_PASSWORD=$password") -Encoding ASCII
  }

  # Kompyuter yonganda, hech kim kirmasa ham ishlaydi. To'xtab qolsa, bir daqiqada qayta ko'tariladi.
  $run = New-ScheduledTaskAction -Execute $node -Argument "--disable-warning=ExperimentalWarning `"$PSScriptRoot\ishga-tushir.mjs`" `"$base`"" -WorkingDirectory $app
  $boot = New-ScheduledTaskTrigger -AtStartup
  $again = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 1)
  $rules = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -Priority 5
  $who = New-ScheduledTaskPrincipal -UserId 'S-1-5-19' -LogonType ServiceAccount
  Register-ScheduledTask -TaskName $task -Action $run -Trigger $boot, $again -Settings $rules -Principal $who -Description 'Med Soft klinika dasturi' -Force | Out-Null

  # Faqat shu tarmoqdagi qurilmalar kiradi, internetdan kirilmaydi
  Remove-NetFirewallRule -Name 'MedSoft' -ErrorAction SilentlyContinue
  New-NetFirewallRule -Name 'MedSoft' -DisplayName 'Med Soft' -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port -RemoteAddress LocalSubnet -Program $node -Profile Any | Out-Null

  # Rozetkaga ulangan kompyuter uxlab qolmasin
  & powercfg.exe /change standby-timeout-ac 0
  & powercfg.exe /change hibernate-timeout-ac 0

  Start-ScheduledTask -TaskName $task
  $ready = $false
  for ($i = 0; $i -lt 60 -and -not $ready; $i++) {
    Start-Sleep 1
    try { $ready = (Invoke-RestMethod "http://127.0.0.1:$port/api/health" -TimeoutSec 3).ok } catch { }
  }
  if (-not $ready) { throw "Dastur ishga tushmadi. Sababi: $base\jurnal.txt" }
  if ($password) { Set-Content $conf $lines -Encoding ASCII } # parol bazada shifrlangan, ochiq holda qolmaydi

  $tail = if ($port -eq 80) { '' } else { ":$port" }
  $ip = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1 | ForEach-Object { @($_.IPv4Address)[0].IPAddress }
  $site = if ($ip) { "http://$ip$tail" } else { "http://$($env:COMPUTERNAME.ToLower())$tail" }
  if ($Natija) { Set-Content $Natija @('[r]', 'holat=ok', "sayt=$site", "shu=http://localhost$tail", "parol=$password") -Encoding Unicode }
} catch {
  if ($Natija) { Set-Content $Natija @('[r]', 'holat=xato', "xato=$($_.Exception.Message)") -Encoding Unicode }
  Write-Output $_.Exception.Message
  exit 1
}
