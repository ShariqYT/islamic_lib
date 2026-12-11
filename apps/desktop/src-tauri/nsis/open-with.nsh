; Register as an option only: do not change file defaults or UserChoice.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\RegisteredApplications" "IslamicLib NSIS" "Software\IslamicLib\Capabilities\NSIS"
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS" "ApplicationName" "IslamicLib"
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS" "ApplicationDescription" "IslamicLib audio player"
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS" "ApplicationIcon" '$"$INSTDIR\${MAINBINARYNAME}.exe$",0'
  WriteRegStr SHCTX "Software\Classes\IslamicLib.NSIS.Audio" "" "IslamicLib audio recording"
  WriteRegStr SHCTX "Software\Classes\IslamicLib.NSIS.Audio" "FriendlyTypeName" "IslamicLib audio recording"
  WriteRegStr SHCTX "Software\Classes\IslamicLib.NSIS.Audio\DefaultIcon" "" '$"$INSTDIR\${MAINBINARYNAME}.exe$",0'
  WriteRegStr SHCTX "Software\Classes\IslamicLib.NSIS.Audio\shell\open\command" "" '$"$INSTDIR\${MAINBINARYNAME}.exe$" $"%1$"'
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".mp3" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.mp3\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".wav" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.wav\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".ogg" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.ogg\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".oga" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.oga\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".opus" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.opus\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".flac" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.flac\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".m4a" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.m4a\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".aac" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.aac\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  WriteRegStr SHCTX "Software\IslamicLib\Capabilities\NSIS\FileAssociations" ".wma" "IslamicLib.NSIS.Audio"
  WriteRegStr SHCTX "Software\Classes\.wma\OpenWithProgids" "IslamicLib.NSIS.Audio" ""
  !insertmacro UPDATEFILEASSOC
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  DeleteRegValue SHCTX "Software\Classes\.mp3\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegValue SHCTX "Software\Classes\.wav\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegValue SHCTX "Software\Classes\.ogg\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegValue SHCTX "Software\Classes\.oga\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegValue SHCTX "Software\Classes\.opus\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegValue SHCTX "Software\Classes\.flac\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegValue SHCTX "Software\Classes\.m4a\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegValue SHCTX "Software\Classes\.aac\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegValue SHCTX "Software\Classes\.wma\OpenWithProgids" "IslamicLib.NSIS.Audio"
  DeleteRegKey SHCTX "Software\Classes\IslamicLib.NSIS.Audio"
  DeleteRegKey SHCTX "Software\IslamicLib\Capabilities\NSIS"
  DeleteRegValue SHCTX "Software\RegisteredApplications" "IslamicLib NSIS"
  !insertmacro UPDATEFILEASSOC
!macroend
