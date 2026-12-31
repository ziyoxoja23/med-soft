# Boshlash menyusidagi "Med Soft: admin parolini tiklash"
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrators')) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""; exit
}
$app = (Resolve-Path "$PSScriptRoot\..\..").Path
Write-Host ''
& "$app\node.exe" --disable-warning=ExperimentalWarning "$PSScriptRoot\parol.mjs" (Join-Path $env:ProgramData 'MedSoft')
Write-Host ''
if (-not $env:CI) { Read-Host 'Parolni yozib oling, keyin Enter bosing' }
