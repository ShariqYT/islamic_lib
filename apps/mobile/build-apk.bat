@echo off
setlocal enabledelayedexpansion
title Build IslamicLib Player APK, Android
cd /d %~dp0

echo ============================================================
echo  IslamicLib Player - Build Android APK, native Kotlin app
echo  Needs: Android Studio, free, plus Android SDK "Android 15, API 35"
echo  https://developer.android.com/studio
echo  Java: 17-23 ONLY, Gradle 8.11.1 + Kotlin cannot run on JDK 24+
echo ============================================================
echo   Tip: "build-apk.bat clean" wipes stale outputs + stops daemons first.
echo         "build-apk.bat nodeamon" runs in-process to expose JVM crashes.
echo ============================================================
echo.

rem --- Android SDK -------------------------------------------------------
if "%ANDROID_HOME%"=="" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"

rem --- Java --------------------------------------------------------------
rem Kotlin 2.0.21 cannot parse JDK 25 versions, "25.0.4.1" throws
rem IllegalArgumentException during build-script compilation), so a
rem compatible JDK 17/21 must be found. Escape hatch: ISLAMICLIB_JDK=C:\path\to\jdk

set "FOUND_JDK="

if defined ISLAMICLIB_JDK if exist "%ISLAMICLIB_JDK%\bin\java.exe" set "FOUND_JDK=%ISLAMICLIB_JDK%"

if not defined FOUND_JDK if defined JAVA_HOME call :checkjdk "%JAVA_HOME%" && set "FOUND_JDK=%JAVA_HOME%"

if not defined FOUND_JDK (
  rem Well-known JDK 17 / 21 / 23 install locations: Eclipse Temurin, Microsoft, Oracle, Zulu
  for %%D in (
    "%ProgramFiles%\Eclipse Adoptium"
    "%ProgramFiles%\Microsoft"
    "%ProgramFiles%\Temurin"
    "%ProgramFiles%\Java"
    "%ProgramFiles%\Zulu"
    "%ProgramFiles%\Android\Android Studio\jbr"
    "%ProgramFiles(x86)%\Android\Android Studio\jbr"
  ) do (
    if not defined FOUND_JDK if exist "%%~D" (
      rem exact match: studio jbr / explicit dirs
      if exist "%%~D\bin\java.exe" (
        call :checkjdk "%%~D" && set "FOUND_JDK=%%~D"
      ) else (
        for /d %%V in ("%%~D\jdk-17*" "%%~D\jdk-21*" "%%~D\jdk-23*" "%%~D\temurin-17*" "%%~D\temurin-21*" "%%~D\msopenjdk-17*" "%%~D\msopenjdk-21*") do (
          if not defined FOUND_JDK if exist "%%~V\bin\java.exe" (
            call :checkjdk "%%~V" && set "FOUND_JDK=%%~V"
          )
        )
      )
    )
  )
)

if not defined FOUND_JDK if exist "%LOCALAPPDATA%\Programs\Eclipse Adoptium" (
  for /d %%V in ("%LOCALAPPDATA%\Programs\Eclipse Adoptium\jdk-17*" "%LOCALAPPDATA%\Programs\Eclipse Adoptium\jdk-21*" "%LOCALAPPDATA%\Programs\Eclipse Adoptium\jdk-23*") do (
    if not defined FOUND_JDK if exist "%%~V\bin\java.exe" call :checkjdk "%%~V" && set "FOUND_JDK=%%~V"
  )
)

rem Gradle's auto-provisioned toolchains: downloaded earlier by any build
if not defined FOUND_JDK if exist "%USERPROFILE%\.gradle\jdks" (
  for /d %%V in ("%USERPROFILE%\.gradle\jdks\*") do (
    if not defined FOUND_JDK if exist "%%~V\bin\java.exe" call :checkjdk "%%~V" && set "FOUND_JDK=%%~V"
  )
)
rem Android Studio's bundled jbr-* alongside jbr: some Studio builds ship both
if not defined FOUND_JDK if exist "%ProgramFiles%\Android\Android Studio" (
  for /d %%V in ("%ProgramFiles%\Android\Android Studio\jbr-*") do (
    if not defined FOUND_JDK if exist "%%~V\bin\java.exe" call :checkjdk "%%~V" && set "FOUND_JDK=%%~V"
  )
)

rem Report-only: list any newer JDKs, 24+, that exist but cannot run this
rem build, so the rejection reason is visible instead of a silent miss.
if not defined FOUND_JDK for %%D in ("%ProgramFiles%\Eclipse Adoptium" "%ProgramFiles%\Microsoft" "%ProgramFiles%\Java" "%ProgramFiles%\Zulu" "%LOCALAPPDATA%\Programs\Eclipse Adoptium") do (
  if exist "%%~D" for /d %%V in ("%%~D\jdk-24*" "%%~D\jdk-25*" "%%~D\jdk-26*" "%%~D\jdk-27*" "%%~D\jdk-28*" "%%~D\jdk-29*") do (
    if exist "%%~V\bin\java.exe" call :checkjdk "%%~V"
  )
)

if not defined FOUND_JDK (
  echo.
  echo ERROR: no JDK 17-23 found on this PC. See ^"skip:^" lines above for
  echo the JDKs that were found but rejected.
  echo.
  echo Why: the build runs on Gradle 8.11.1 + Kotlin 2.0.21, which do NOT
  echo support JDK 24 or newer. Your Android Studio bundles JBR 25 ^(or
  echo newer^) and any ^"latest Java^" you install ^(JDK 25/27^) is rejected
  echo for the same reason - that is expected, not a detection bug.
  echo.
  echo NOTE: Android SDK platforms ^(API 34/35/36, i.e. Android 14/15/16^)
  echo and Android 17 are NOT a JDK - installing more of them does not
  echo provide one. You need a separate JDK installation.
  echo.
  echo FIX - install Temurin JDK 21 ^(LTS, recommended^) with:
  echo   winget install EclipseAdoptium.Temurin.21.JDK
  echo or JDK 17 instead:
  echo   winget install EclipseAdoptium.Temurin.17.JDK
  echo or download from https://adoptium.net/temurin/releases/?version=21
  echo.
  echo Then just re-run this script - it finds the new JDK automatically.
  echo To point at a specific install instead, set ISLAMICLIB_JDK first:
  echo   set ISLAMICLIB_JDK=C:\Program Files\Eclipse Adoptium\jdk-21.0.x-hotspot
  pause
  exit /b 1
)

set "JAVA_HOME=%FOUND_JDK%"
set "PATH=%JAVA_HOME%\bin;%PATH%"
echo Using JDK: %JAVA_HOME%

if not exist "%ANDROID_HOME%\platforms\android-35" (
  echo ERROR: Android SDK platform 35 not found in %ANDROID_HOME%.
  echo Open Android Studio -^> Settings -^> SDK Manager -^> install
  echo "Android 15 ^(API 35^)" - then run this again.
  pause
  exit /b 1
)

echo.
set "RUNCLEAN=0"
set "GRADLE_FLAGS=--stacktrace"
echo %* | findstr /i /c:"clean" >nul && set "RUNCLEAN=1"
echo %* | findstr /i /c:"nodeamon" >nul && set "GRADLE_FLAGS=--stacktrace --no-daemon"

if "%RUNCLEAN%"=="1" (
  echo.
  echo Cleaning stale build outputs and stopping all Gradle daemons...
  call gradlew.bat --stop >nul 2>&1
  rmdir /s /q "app\build" 2>nul
  rmdir /s /q "build" 2>nul
  echo Clean done - full rebuild from scratch.
)

if "%GRADLE_FLAGS%"=="--stacktrace --no-daemon" (
  echo Running with --no-daemon so a JVM crash prints its real error inline.
)

echo.
echo Building the APK, first build downloads Gradle + Media3...
call "%JAVA_HOME%\bin\java.exe" -version 2>&1 | findstr /i version
call gradlew.bat assembleDebug %GRADLE_FLAGS%
if errorlevel 1 (
  echo.
  echo ERROR: Gradle build failed - see the stacktrace above.
  echo If it mentions stale dex archives, duplicate classes or a
  echo vanished daemon, run:  apps\mobile\build-apk.bat clean
  pause
  exit /b 1
)

copy /Y "app\build\outputs\apk\debug\app-debug.apk" "IslamicLib-debug.apk" >nul
echo.
echo ============================================================
echo  DONE! APK ready: %~dp0IslamicLib-debug.apk
echo  Copy it to your phone and tap it to install.
echo  The app opens as an offline player for the music already
echo  on your phone. The player only scans and plays local audio.
echo ============================================================
start "" "%~dp0"
pause
exit /b 0

:checkjdk
rem %1 = candidate JDK home; exit 0 iff java reports 17.x - 23.x.
rem Capture java -version to a temp file and read the line that names the
rem version, no pipe inside the for command (quote-safe on every cmd).
set "JV="
set "TMPF=%TEMP%\islamiclib_jdkver_%RANDOM%.tmp"
"%~1\bin\java.exe" -version >"%TMPF%" 2>&1
for /f "tokens=3" %%v in ('findstr /i /c:version "%TMPF%"') do set "JV=%%v"
del /q "%TMPF%" >nul 2>&1
if "%JV%"=="" (
  echo   skip: "%~1" ^(java -version did not report a version^)
  exit /b 1
)
set "JV=%JV:"=%"
echo %JV% | findstr /R /B /C:"17." /C:"18." /C:"19." /C:"20." /C:"21." /C:"22." /C:"23." >nul
if errorlevel 1 (
  echo   skip: v%JV% at "%~1" ^(too new/old for this build^)
  exit /b 1
)
exit /b 0
