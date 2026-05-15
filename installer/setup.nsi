; NSIS Installer for Aziz Smart Academy
; Requires NSIS: https://nsis.sourceforge.io/

Unicode True

!define PRODUCT_NAME "أكاديمية عزيز الذكية"
!define PRODUCT_VERSION "1.0.0"
!define PRODUCT_PUBLISHER "Aziz Academy"

Name "${PRODUCT_NAME}"
OutFile "AzizSmartAcademy-Setup.exe"
InstallDir "$PROGRAMFILES\AzizSmartAcademy"
RequestExecutionLevel admin

Section "Install"
  SetOutPath "$INSTDIR"
  File /r "..\app\*"
  File /r "..\electron\*"
  File "..\package.json"

  CreateDirectory "$SMPROGRAMS\Aziz Smart Academy"
  CreateShortCut "$SMPROGRAMS\Aziz Smart Academy\أكاديمية عزيز الذكية.lnk" "$INSTDIR\electron\main.js"
  CreateShortCut "$DESKTOP\أكاديمية عزيز الذكية.lnk" "$INSTDIR\electron\main.js"

  WriteUninstaller "$INSTDIR\uninstall.exe"
SectionEnd

Section "Uninstall"
  RMDir /r "$INSTDIR"
  RMDir /r "$SMPROGRAMS\Aziz Smart Academy"
  Delete "$DESKTOP\أكاديمية عزيز الذكية.lnk"
SectionEnd
