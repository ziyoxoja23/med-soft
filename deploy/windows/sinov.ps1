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

# O'rnatuvchi oynalari: tugma bosib o'tiladi, har bir yozuv o'z joyiga sig'ishi o'lchanadi
Add-Type -ReferencedAssemblies System.Drawing @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class Oyna {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; }
  delegate bool F(IntPtr h, IntPtr p);
  [DllImport("user32")] static extern bool EnumChildWindows(IntPtr h, F f, IntPtr p);
  [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, StringBuilder l);
  [DllImport("user32")] static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern int DrawText(IntPtr dc, string s, int n, ref R r, uint f);
  [DllImport("user32")] static extern IntPtr GetDC(IntPtr h);
  [DllImport("gdi32")] static extern IntPtr SelectObject(IntPtr dc, IntPtr o);
  [DllImport("user32")] static extern IntPtr GetDlgItem(IntPtr h, int id);
  [DllImport("user32")] static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  public static void Keyingi(IntPtr h) { PostMessage(GetDlgItem(h, 1), 0x00F5, IntPtr.Zero, IntPtr.Zero); }
  public static string[] Yozuvlar(IntPtr top) {
    var rows = new List<string>();
    EnumChildWindows(top, (h, p) => {
      if (!IsWindowVisible(h)) return true;
      var c = new StringBuilder(64); GetClassName(h, c, 64); var s = new StringBuilder(4000); SendMessage(h, 0x0D, (IntPtr)4000, s);
      if (s.ToString().Trim().Length == 0) return true;
      R r; GetWindowRect(h, out r); int w = r.r - r.l, k = r.b - r.t; var need = new R { r = w };
      var dc = GetDC(h); SelectObject(dc, SendMessage(h, 0x31, IntPtr.Zero, IntPtr.Zero));
      DrawText(dc, s.ToString(), -1, ref need, 0x410u);
      rows.Add((need.b > k + 2 || need.r > w ? "SIGMAYDI " : "sigadi ") + c + " " + w + "x" + k + " kerak " + need.r + "x" + need.b + " | " + s.ToString().Replace("\r", "").Replace("\n", " / "));
      return true;
    }, IntPtr.Zero);
    return rows.ToArray();
  }
}
'@
$ui = Start-Process $Exe -PassThru
for ($i = 0; $i -lt 20 -and $ui.MainWindowHandle -eq 0; $i++) { Start-Sleep 1; $ui.Refresh() }
$first = [Oyna]::Yozuvlar($ui.MainWindowHandle); $first; [Oyna]::Keyingi($ui.MainWindowHandle); $last = @()
for ($i = 0; $i -lt 60 -and -not ($last -match 'Tugatish'); $i++) { Start-Sleep 1; $last = [Oyna]::Yozuvlar($ui.MainWindowHandle) }
$last
Check 'oxirgi oyna chiqdi' ([bool]($last -match 'Tugatish'))
Check "yozuvlar oynaga sig'adi" (-not (($first + $last) -match '^SIGMAYDI'))
$ui | Stop-Process -Force

for ($i = 0; $i -lt 60 -and -not (Health $here); $i++) { Start-Sleep 1 }
Start-Process "$app\ochirish.exe" -ArgumentList '/S' -Wait
for ($i = 0; $i -lt 60 -and (Test-Path "$app\node.exe"); $i++) { Start-Sleep 1 }
Check "o'chirilganda dastur ketadi, baza qoladi" (-not (Test-Path "$app\node.exe") -and (Test-Path "$base\data\med-soft.db") -and -not (Get-ScheduledTask 'Med Soft' -ErrorAction SilentlyContinue))
Write-Host "::notice::HAMMASI OK: $done"
