Unicode True
!include "MUI2.nsh"
Name "TLDW"
OutFile "TLDW-0.1.0-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\TLDW"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
Icon "..\desktop\TLDW.ico"
UninstallIcon "..\desktop\TLDW.ico"
VIProductVersion "0.1.0.0"
VIAddVersionKey "ProductName" "TLDW"
VIAddVersionKey "FileDescription" "TLDW — teamo loh demo viewer"
VIAddVersionKey "FileVersion" "0.1.0"
VIAddVersionKey "LegalCopyright" "TLDW / CS2d.app and contributors"
!define MUI_ICON "..\desktop\TLDW.ico"
!define MUI_UNICON "..\desktop\TLDW.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\TLDW.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "English"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\TLDW"
Section
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "win-x64\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\TLDW.lnk" "$INSTDIR\TLDW.exe"
  CreateShortcut "$DESKTOP\TLDW.lnk" "$INSTDIR\TLDW.exe"
  WriteRegStr HKCU "${REGKEY}" "DisplayName" "TLDW"
  WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "0.1.0"
  WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\TLDW.exe"
  WriteRegStr HKCU "${REGKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  Delete "$SMPROGRAMS\TLDW.lnk"
  Delete "$DESKTOP\TLDW.lnk"
  DeleteRegKey HKCU "${REGKEY}"
  !include "remove-files.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR\resources"
  RMDir "$INSTDIR\locales"
  RMDir "$INSTDIR"
SectionEnd
