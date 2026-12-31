; Med Soft o'rnatuvchisi. Yig'ish: deploy/windows/yigish.sh
Unicode true
!include MUI2.nsh
!include nsDialogs.nsh
!include WinVer.nsh
!include x64.nsh
!include FileFunc.nsh

Name "Med Soft"
OutFile "${CHIQISH}"
InstallDir "$PROGRAMFILES64\MedSoft"
RequestExecutionLevel admin
ManifestDPIAware true
AutoCloseWindow true ; parol oynasi "Oldinga" bosilishini kutmaydi
BrandingText " "
SetCompressor /SOLID lzma
VIProductVersion "${VERSIYA}.0"
VIAddVersionKey "ProductName" "Med Soft"
VIAddVersionKey "FileDescription" "Med Soft klinika dasturi"
VIAddVersionKey "FileVersion" "${VERSIYA}"
VIAddVersionKey "LegalCopyright" "Med Soft"

!define PS '"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File'
!define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\MedSoft"
!define MENU "$SMPROGRAMS\Med Soft"
!define MUI_ICON "belgi.ico"
!define MUI_UNICON "belgi.ico"
!define MUI_ABORTWARNING

!define MUI_WELCOMEPAGE_TITLE "Med Soft'ni o'rnatish"
!define MUI_WELCOMEPAGE_TEXT "Dastur faqat shu kompyuterga o'rnatiladi. Boshqa kompyuter va telefonlar klinika tarmog'idan havola orqali kiradi.$\r$\n$\r$\nO'rnatuvchining o'zi:$\r$\n- dasturni kompyuter yonganda ishga tushadigan qiladi$\r$\n- klinika tarmog'idan kirishga ruxsat beradi$\r$\n- rozetkadagi kompyuter uxlab qolishini o'chiradi$\r$\n$\r$\nBu 1-2 daqiqa oladi."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
Page custom Tayyor TayyorChiqish
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Uzbek"
; NSIS'ning o'zbekcha tarjimasida xato va buzilgan harflar bor
MiscButtonText "< Orqaga" "Keyingi >" "Bekor" "Yopish"
InstallButtonText "O'rnatish"
UninstallButtonText "O'chirish"
DetailsButtonText "Batafsil"
CompletedText "Tayyor"

Var Natija
Var Sayt
Var Shu
Var Parol
Var Ochish

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Med Soft uchun 64 bitli Windows 10 yoki yangirog'i kerak." /SD IDOK
    Abort
  ${EndIf}
  SetRegView 64
  SetShellVarContext all
  InitPluginsDir
  StrCpy $Natija "$PLUGINSDIR\natija.ini"
FunctionEnd

Section
  SetOutPath $INSTDIR
  ${If} ${FileExists} "$INSTDIR\deploy\windows\sozla.ps1"
    DetailPrint "Eski versiya to'xtatilyapti..."
    nsExec::ExecToLog '${PS} "$INSTDIR\deploy\windows\sozla.ps1" -Amal toxta'
    Pop $0
    ; faqat dasturning o'z papkalari, ma'lumotlar ProgramData ichida
    RMDir /r "$INSTDIR\core"
    RMDir /r "$INSTDIR\server"
    RMDir /r "$INSTDIR\dist"
    RMDir /r "$INSTDIR\deploy"
    RMDir /r "$INSTDIR\node_modules"
  ${EndIf}
  File /r "${MANBA}\*"
  WriteUninstaller "$INSTDIR\ochirish.exe"

  DetailPrint "Dastur sozlanyapti va ishga tushirilyapti..."
  nsExec::ExecToLog '${PS} "$INSTDIR\deploy\windows\sozla.ps1" -Amal ornat -Natija "$Natija"'
  Pop $0
  ${If} $0 != 0
    ReadINIStr $1 $Natija r xato
    DetailPrint "$1"
    SetErrorLevel 2
    MessageBox MB_ICONSTOP "O'rnatish tugamadi.$\r$\n$1$\r$\n$\r$\nShu oynaning rasmini dasturchiga yuboring." /SD IDOK
    Abort
  ${EndIf}
  ReadINIStr $Sayt $Natija r sayt
  ReadINIStr $Shu $Natija r shu
  ReadINIStr $Parol $Natija r parol
  Delete $Natija
  ; sinov uchun: MedSoft-Ornatish.exe /S /NATIJA=C:\fayl.txt
  ${GetParameters} $1
  ClearErrors
  ${GetOptions} $1 "/NATIJA=" $2
  ${IfNot} ${Errors}
    FileOpen $3 $2 w
    FileWrite $3 "$Sayt$\r$\n$Shu$\r$\n$Parol$\r$\n"
    FileClose $3
  ${EndIf}

  WriteINIStr "$INSTDIR\Med Soft.url" "InternetShortcut" "URL" "$Shu"
  WriteINIStr "$INSTDIR\Med Soft.url" "InternetShortcut" "IconFile" "$INSTDIR\belgi.ico"
  WriteINIStr "$INSTDIR\Med Soft.url" "InternetShortcut" "IconIndex" "0"
  CreateDirectory "${MENU}"
  CreateShortCut "$DESKTOP\Med Soft.lnk" "$INSTDIR\Med Soft.url" "" "$INSTDIR\belgi.ico"
  CreateShortCut "${MENU}\Med Soft.lnk" "$INSTDIR\Med Soft.url" "" "$INSTDIR\belgi.ico"
  CreateShortCut "${MENU}\Admin parolini tiklash.lnk" "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" '-NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\deploy\windows\parol.ps1"' "$INSTDIR\belgi.ico"
  CreateShortCut "${MENU}\Zaxirani fleshkaga ko'chirish.lnk" "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" '-NoProfile -STA -ExecutionPolicy Bypass -File "$INSTDIR\deploy\windows\zaxira.ps1"' "$INSTDIR\belgi.ico"
  WriteRegStr HKLM "${REG}" "DisplayName" "Med Soft"
  WriteRegStr HKLM "${REG}" "DisplayVersion" "${VERSIYA}"
  WriteRegStr HKLM "${REG}" "DisplayIcon" "$INSTDIR\belgi.ico"
  WriteRegStr HKLM "${REG}" "UninstallString" '"$INSTDIR\ochirish.exe"'
SectionEnd

!macro Qator y matn qiymat
  ${NSD_CreateLabel} 0 ${y}u 34% 10u "${matn}"
  Pop $0
  ${NSD_CreateText} 35% ${y}u 65% 13u "${qiymat}"
  Pop $0
  SendMessage $0 ${EM_SETREADONLY} 1 0
!macroend

Function Tayyor
  !insertmacro MUI_HEADER_TEXT "Tayyor, Med Soft ishlayapti" "Shu ma'lumotlarni yozib oling yoki oynani rasmga oling"
  nsDialogs::Create 1018
  Pop $0
  !insertmacro Qator 2 "Sayt havolasi:" "$Sayt"
  !insertmacro Qator 20 "Ilova havolasi:" "$Sayt/ilova"
  ${If} $Parol != ""
    !insertmacro Qator 38 "Login:" "admin"
    !insertmacro Qator 56 "Parol:" "$Parol"
  ${Else}
    ${NSD_CreateLabel} 0 40u 100% 20u "Dastur yangilandi. Baza, login va parollar avvalgidek qoldi."
    Pop $0
  ${EndIf}
  ${NSD_CreateLabel} 0 74u 100% 44u "Havolani klinika tarmog'iga (Wi-Fi yoki kabel) ulangan istalgan kompyuter yoki telefon brauzerida oching. Bu kompyuter doim yoniq tursin. Parol keyin ko'rsatilmaydi, unutilsa, Boshlash menyusidagi $\"Admin parolini tiklash$\" yordam beradi."
  Pop $0
  ${NSD_CreateCheckbox} 0 122u 100% 12u "Yopilganda saytni ochish"
  Pop $Ochish
  ${NSD_Check} $Ochish
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Tugatish"
  GetDlgItem $0 $HWNDPARENT 2
  EnableWindow $0 0
  GetDlgItem $0 $HWNDPARENT 3
  EnableWindow $0 0
  nsDialogs::Show
FunctionEnd
Function TayyorChiqish
  ${NSD_GetState} $Ochish $0
  ${If} $0 == ${BST_CHECKED}
    ExecShell "open" "$Shu"
  ${EndIf}
FunctionEnd

Function un.onInit
  SetRegView 64
  SetShellVarContext all
FunctionEnd
Section "Uninstall"
  nsExec::ExecToLog '${PS} "$INSTDIR\deploy\windows\sozla.ps1" -Amal ochir'
  Pop $0
  RMDir /r "$INSTDIR\core"
  RMDir /r "$INSTDIR\server"
  RMDir /r "$INSTDIR\dist"
  RMDir /r "$INSTDIR\deploy"
  RMDir /r "$INSTDIR\node_modules"
  Delete "$INSTDIR\node.exe"
  Delete "$INSTDIR\package.json"
  Delete "$INSTDIR\belgi.ico"
  Delete "$INSTDIR\Med Soft.url"
  Delete "$INSTDIR\ochirish.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\Med Soft.lnk"
  Delete "${MENU}\Med Soft.lnk"
  Delete "${MENU}\Admin parolini tiklash.lnk"
  Delete "${MENU}\Zaxirani fleshkaga ko'chirish.lnk"
  RMDir "${MENU}"
  DeleteRegKey HKLM "${REG}"
  MessageBox MB_ICONINFORMATION "Dastur olib tashlandi. Bemorlar bazasi va zaxira nusxalar o'chirilmadi: C:\ProgramData\MedSoft" /SD IDOK
SectionEnd
