# Boshlash menyusidagi "Med Soft: zaxirani fleshkaga ko'chirish"
param([string]$Joy)
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrators')) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -STA -ExecutionPolicy Bypass -File `"$PSCommandPath`""; exit
}
$from = Join-Path $env:ProgramData 'MedSoft\zaxira'
if (-not $Joy) {
  Add-Type -AssemblyName System.Windows.Forms
  $pick = New-Object Windows.Forms.FolderBrowserDialog
  $pick.Description = "Fleshka yoki boshqa diskni tanlang. Nusxada bemorlar ma'lumoti bor, uni qulflanadigan joyda saqlang."
  if ($pick.ShowDialog() -ne 'OK') { exit }
  $Joy = $pick.SelectedPath
}
& robocopy.exe $from (Join-Path $Joy 'MedSoft-zaxira') /E /XO /R:1 /W:1 /NFL /NDL /NJH /NP
$bad = $LASTEXITCODE -ge 8
Write-Host $(if ($bad) { "XATO: nusxa to'liq ko'chmadi" } else { "Tayyor: $(Join-Path $Joy 'MedSoft-zaxira')" })
if (-not $env:CI) { Read-Host 'Yopish uchun Enter bosing' }
exit [int]$bad
