; Branded nsDialogs pages for Tauri 2.13.0. The underlying installer sections,
; upgrade detection and uninstall pages remain in the vendored Tauri template.
!include nsDialogs.nsh
!include LogicLib.nsh

Var PremiumDialog
Var PremiumControl
Var PremiumPath
Var PremiumShortcut
Var PremiumShortcutControl
Var PremiumLaunchControl
Var PremiumLaunch
Var PremiumBrandBitmap
Var PremiumFont
Var PremiumTitleFont

!macro PremiumLabel X Y W H TEXT COLOR BG
  ${NSD_CreateLabel} ${X} ${Y} ${W} ${H} "${TEXT}"
  Pop $PremiumControl
  SetCtlColors $PremiumControl ${COLOR} ${BG}
  SendMessage $PremiumControl ${WM_SETFONT} $PremiumFont 1
!macroend

!macro PremiumHeading X Y W H TEXT
  ${NSD_CreateLabel} ${X} ${Y} ${W} ${H} "${TEXT}"
  Pop $PremiumControl
  SetCtlColors $PremiumControl 1B2441 F8F5EE
  SendMessage $PremiumControl ${WM_SETFONT} $PremiumTitleFont 1
!macroend

; Controls use dialog units so Windows scales them with system font and DPI.
!macro PremiumShell STEP
  ; 1044 is the full welcome/finish area, avoiding a stale MUI header.
  nsDialogs::Create 1044
  Pop $PremiumDialog
  ${If} $PremiumDialog == error
    Abort
  ${EndIf}
  SetCtlColors $PremiumDialog 1B2441 F8F5EE
  CreateFont $PremiumFont "Segoe UI" 9
  CreateFont $PremiumTitleFont "Georgia" 18 700
  ${NSD_CreateLabel} 0 0 96u 100% ""
  Pop $PremiumControl
  SetCtlColors $PremiumControl E7D095 17213B
  ${NSD_CreateBitmap} 8u 8u 27u 27u ""
  Pop $PremiumControl
  ${NSD_SetStretchedImage} $PremiumControl "$PLUGINSDIR\premium-brand.bmp" $PremiumBrandBitmap
  !insertmacro PremiumLabel 39u 10u 53u 13u "IslamicLib" E7D095 17213B
  !insertmacro PremiumLabel 39u 24u 53u 18u "DESKTOP PLAYER" ADB8D3 17213B
  !if ${STEP} == 1
    !insertmacro PremiumLabel 10u 55u 78u 13u "01   Welcome" F7D987 17213B
  !else
    !insertmacro PremiumLabel 10u 55u 78u 13u "01   Welcome" ADB8D3 17213B
  !endif
  !if ${STEP} == 2
    !insertmacro PremiumLabel 10u 75u 78u 13u "02   Preferences" F7D987 17213B
  !else
    !insertmacro PremiumLabel 10u 75u 78u 13u "02   Preferences" ADB8D3 17213B
  !endif
  !insertmacro PremiumLabel 10u 95u 78u 13u "03   Installation" ADB8D3 17213B
  !if ${STEP} == 4
    !insertmacro PremiumLabel 10u 115u 78u 13u "04   All set" F7D987 17213B
  !else
    !insertmacro PremiumLabel 10u 115u 78u 13u "04   All set" ADB8D3 17213B
  !endif
  !insertmacro PremiumLabel 10u 150u 78u 12u "MADE FOR STILLNESS" ADB8D3 17213B
!macroend

Function PremiumWelcome
  Call SkipIfPassive
  !insertmacro PremiumShell 1
  !insertmacro PremiumLabel 111u 9u 178u 13u "A QUIETER SPACE TO LISTEN" A47833 F8F5EE
  !insertmacro PremiumHeading 111u 27u 178u 40u "Welcome to$\r$\nIslamicLib."
  !insertmacro PremiumLabel 111u 74u 180u 32u "Bring your recordings, Qur'an and daily practice together in one thoughtful space." 4F586B F8F5EE
  !insertmacro PremiumLabel 111u 126u 178u 24u "YOUR LISTENING ROOM$\r$\nA calmer place for what matters." 80632D F8F5EE
  nsDialogs::Show
  ${NSD_FreeImage} $PremiumBrandBitmap
FunctionEnd

Function PremiumBrowse
  ; nsDialogs click callbacks pass the control handle on the stack.
  Pop $0
  nsDialogs::SelectFolderDialog "Choose where IslamicLib will be installed" "$INSTDIR"
  Pop $0
  ${If} $0 != error
    ${NSD_SetText} $PremiumPath $0
  ${EndIf}
FunctionEnd

Function PremiumDirectory
  Call SkipIfPassive
  !insertmacro PremiumShell 2
  !insertmacro PremiumLabel 111u 8u 178u 12u "INSTALLATION PREFERENCES" A47833 F8F5EE
  !insertmacro PremiumHeading 111u 23u 178u 25u "Make it yours."
  !insertmacro PremiumLabel 111u 53u 178u 13u "Choose where IslamicLib lives on your device." 4F586B F8F5EE
  !insertmacro PremiumLabel 111u 71u 178u 12u "INSTALL LOCATION" 80632D F8F5EE
  ${NSD_CreateText} 111u 84u 130u 14u "$INSTDIR"
  Pop $PremiumPath
  ${NSD_CreateBrowseButton} 245u 84u 44u 14u "Browse..."
  Pop $PremiumControl
  ${NSD_OnClick} $PremiumControl PremiumBrowse
  ${NSD_CreateCheckbox} 111u 105u 178u 14u "Create a desktop shortcut"
  Pop $PremiumShortcutControl
  SetCtlColors $PremiumShortcutControl 1B2441 F8F5EE
  ${If} $PremiumShortcut == 1
    ${NSD_Check} $PremiumShortcutControl
  ${EndIf}
  !insertmacro PremiumLabel 111u 123u 178u 13u "Your existing files and preferences stay yours." 697286 F8F5EE
  nsDialogs::Show
  ${NSD_FreeImage} $PremiumBrandBitmap
FunctionEnd

Function PremiumDirectoryLeave
  ${NSD_GetText} $PremiumPath $0
  ${If} $0 == ""
    MessageBox MB_ICONEXCLAMATION "Choose an installation folder."
    Abort
  ${EndIf}
  ${GetRoot} "$0" $1
  ${If} $1 == ""
    MessageBox MB_ICONEXCLAMATION "Choose an absolute installation folder."
    Abort
  ${EndIf}
  StrCpy $2 $0 2
  ${If} $2 != "\\"
    StrCpy $2 $0 1 2
    ${If} $2 != "\"
      MessageBox MB_ICONEXCLAMATION "Choose an absolute installation folder."
      Abort
    ${EndIf}
  ${EndIf}
  StrCpy $INSTDIR $0
  ${NSD_GetState} $PremiumShortcutControl $PremiumShortcut
FunctionEnd

Function PremiumFinish
  Call SkipIfPassive
  !insertmacro PremiumShell 4
  !insertmacro PremiumLabel 111u 9u 178u 12u "ALL SET" A47833 F8F5EE
  !insertmacro PremiumHeading 111u 28u 178u 25u "Your space is ready."
  !insertmacro PremiumLabel 111u 60u 178u 27u "IslamicLib is ready to open. Take a breath and settle in." 4F586B F8F5EE
  ${NSD_CreateCheckbox} 111u 100u 178u 14u "Launch IslamicLib"
  Pop $PremiumLaunchControl
  SetCtlColors $PremiumLaunchControl 1B2441 F8F5EE
  ${NSD_Check} $PremiumLaunchControl
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Finish"
  GetDlgItem $0 $HWNDPARENT 3
  EnableWindow $0 0
  GetDlgItem $0 $HWNDPARENT 2
  EnableWindow $0 0
  nsDialogs::Show
  ${NSD_FreeImage} $PremiumBrandBitmap
FunctionEnd

Function PremiumFinishLeave
  ${NSD_GetState} $PremiumLaunchControl $PremiumLaunch
  ${If} $PremiumShortcut == 1
    Call CreateOrUpdateDesktopShortcut
  ${EndIf}
  ${If} $PremiumLaunch == ${BST_CHECKED}
    Call RunMainBinary
  ${EndIf}
FunctionEnd
