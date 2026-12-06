@echo off
title Build IslamicLib Player APK (Android)
cd /d %~dp0

echo ============================================================
echo  IslamicLib Player - Build Android APK (native Kotlin app)
echo  Needs: Android Studio (free - includes the JDK and the
echo  Android SDK): https://developer.android.com/studio
echo  In Android Studio's SDK Manager install "Android 15 (API 35)".
echo ============================================================
echo.

rem --- Android SDK -------------------------------------------------------
if "%ANDROID_HOME%"=="" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"

rem --- Java: PREFER Android Studio's bundled JBR --------------------------
rem Gradle 8.11.1 cannot run on the newest system JDKs (the failure you saw
rem printed only "25.0.4.1" right after the daemon started). The JDK bundled
rem with Android Studio is always compatible, so use it whenever present.
set "JBR=%ProgramFiles%\Android\Android Studio\jbr"
if exist "%JBR%\bin\java.exe" set "JAVA_HOME=%JBR%"
if "%JAVA_HOME%"=="" (
  if exist "%ProgramFiles(x86)%\Android\Android Studio\jbr\bin\java.exe" set "JAVA_HOME=%ProgramFiles(x86)%\Android\Android Studio\jbr"
)

if "%JAVA_HOME%"=="" (
  where java >nul 2>&1
  if errorlevel 1 (
    echo ERROR: Java was not found. Install Android Studio - it includes the
    echo JDK and the Android SDK - then run this again.
    pause
    exit /b 1
  )
  echo WARNING: Android Studio's bundled JDK was not found; using java from PATH:
  where java
  echo If the build fails with a Java/Gradle version error, install Temurin JDK 17
  echo and set JAVA_HOME to it before running this script.
) else (
  echo Using Android Studio JDK: %JAVA_HOME%
)

if not exist "%ANDROID_HOME%\platforms\android-35" (
  echo ERROR: Android SDK platform 35 not found in %ANDROID_HOME%.
  echo Open Android Studio -^> Settings -^> SDK Manager -^> install
  echo "Android 15 (API 35)" - then run this again.
  pause
  exit /b 1
)

echo.
echo Building the APK (first build downloads Gradle + Media3)...
call "%JAVA_HOME%\bin\java.exe" -version 2>&1 | findstr /i version
call gradlew.bat assembleDebug --stacktrace
if errorlevel 1 (
  echo.
  echo ERROR: Gradle build failed - see the stacktrace above.
  echo If the message mentions a Java version, point JAVA_HOME at JDK 17
  echo (the JDK bundled with Android Studio is fine) and retry.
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
