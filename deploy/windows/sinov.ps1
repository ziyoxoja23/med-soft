# O'rnatuvchini haqiqiy Windows'da sinaydi (.github/workflows/windows.yml). Klinika kompyuterida ishlatmang.
param([Parameter(Mandatory)][string]$Exe)
$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'Faqat sinov kompyuterida' }
$Exe = (Resolve-Path $Exe).Path; $base = "$env:ProgramData\MedSoft"; $app = "$env:ProgramFiles\MedSoft"; $said = "$env:TEMP\natija.txt"
function Check($name, $ok) { if (-not $ok) { Write-Host "::error::XATO: $name"; if (Test-Path "$base\jurnal.txt") { Get-Content "$base\jurnal.txt" -Tail 20 }; exit 1 }; Write-Host "OK $name"; $script:done += "$name; " }
function Install { $p = Start-Process $Exe -ArgumentList "/S /NATIJA=$said" -PassThru; Check "o'rnatuvchi tugadi" ($p.WaitForExit(240000)); Check "o'rnatuvchi kodi 0 ($($p.ExitCode))" ($p.ExitCode -eq 0); Get-Content $said }
function Login($url, $password) { try { $r = Invoke-WebRequest "$url/api/login" -Method Post -ContentType 'application/json' -Body (@{ login = 'admin'; password = "$password" } | ConvertTo-Json) -UseBasicParsing -SessionVariable s; $script:web = $s; $r.StatusCode } catch { Write-Host "login: $($_.Exception.Message)"; [int]$_.Exception.Response.StatusCode } }
function Health($url) { try { (Invoke-RestMethod "$url/api/health" -TimeoutSec 3).ok } catch { $false } }
function Node { Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq "$app\node.exe" } }

$site, $here, $password = Install
Write-Host "sayt $site, shu kompyuter $here"
Check 'tarmoq manzilida ochiladi' ((Invoke-WebRequest $site -UseBasicParsing).Content -match 'Med Soft')
Check 'ilova sahifasi' ((Invoke-WebRequest "$site/ilova" -UseBasicParsing).Content -match 'webapp')
$code = Login $site $password
Check "parol bilan kirish (kod $code, parol uzunligi $("$password".Length))" ($code -eq 200)
Check 'demo parol ishlamaydi' ((Login $site 'demo123') -eq 401)
Check 'parol ochiq holda qolmagan' (-not (Select-String -Path "$base\sozlama.env" -Pattern 'ADMIN_PASSWORD'))
Check 'LOCAL SERVICE nomidan ishlaydi' ((Get-CimInstance Win32_Process -Filter "ProcessId=$(@(Node)[0].Id)" | Invoke-CimMethod -MethodName GetOwner).User -eq 'LOCAL SERVICE')
Check 'papkaga oddiy foydalanuvchi kira olmaydi' (-not ((Get-Acl $base).Access | Where-Object { $_.IdentityReference -match 'Users|Everyone' }))
Check 'tarmoq ruxsati faqat ichki tarmoqqa' ((Get-NetFirewallRule -Name MedSoft | Get-NetFirewallAddressFilter).RemoteAddress -eq 'LocalSubnet')
$trigger = (Get-ScheduledTask 'Med Soft').Triggers | ForEach-Object { $_.CimClass.CimClassName }
Check 'kompyuter yonganda ishga tushadi' ($trigger -contains 'MSFT_TaskBootTrigger')

Node | Stop-Process -Force
for ($i = 0; $i -lt 90 -and -not (Health $here); $i++) { Start-Sleep 1 }
Check "yiqilsa o'zi qayta ko'tariladi ($i soniya)" (Health $here)
for ($i = 0; $i -lt 40 -and -not (Test-Path "$base\zaxira\med-soft-*.db"); $i++) { Start-Sleep 1 }
Check 'zaxira nusxa olindi' (Test-Path "$base\zaxira\med-soft-*.db")
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$app\deploy\windows\zaxira.ps1" -Joy "$env:TEMP"
Check "zaxira fleshkaga ko'chdi" (Test-Path "$env:TEMP\MedSoft-zaxira\med-soft-*.db")

$out = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$app\deploy\windows\parol.ps1" 6>&1 | Out-String
$new = [regex]::Match($out, 'Yangi parol: (\w+)').Groups[1].Value
Check 'parol tiklandi' ($new -and (Login $here $new) -eq 200)
Check 'eski parol ishlamaydi' ((Login $here $password) -eq 401)

$again = Install
Check "yangilashda parol o'zgarmaydi" ((-not $again[2]) -and (Login $here $new) -eq 200)

# Oynalar ko'rinishi (rasm)
try {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  New-Item -ItemType Directory -Force rasm | Out-Null
  $shot = { param($n) $a = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $m = New-Object Drawing.Bitmap $a.Width, $a.Height; [Drawing.Graphics]::FromImage($m).CopyFromScreen(0, 0, 0, 0, $m.Size); $m.Save("$PWD\rasm\$n.png") }
  $ui = Start-Process $Exe -PassThru; Start-Sleep 4; $keys = New-Object -ComObject WScript.Shell
  [void]$keys.AppActivate($ui.Id); & $shot 1; $keys.SendKeys('{ENTER}'); Start-Sleep 25; & $shot 2; $ui | Stop-Process -Force -ErrorAction SilentlyContinue
} catch { Write-Host "rasm olinmadi: $_" }

for ($i = 0; $i -lt 60 -and -not (Health $here); $i++) { Start-Sleep 1 }
Start-Process "$app\ochirish.exe" -ArgumentList '/S' -Wait
for ($i = 0; $i -lt 60 -and (Test-Path "$app\node.exe"); $i++) { Start-Sleep 1 }
Check "o'chirilganda dastur ketadi, baza qoladi" (-not (Test-Path "$app\node.exe") -and (Test-Path "$base\data\med-soft.db") -and -not (Get-ScheduledTask 'Med Soft' -ErrorAction SilentlyContinue))
Write-Host "::notice::HAMMASI OK: $done"
