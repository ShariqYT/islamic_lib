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

if "%ANDROID_HOME%"=="" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
if "%JAVA_HOME%"=="" (
  if exist "%ProgramFiles%\Android\Android Studio\jbr\bin\java.exe" set "JAVA_HOME=%ProgramFiles%\Android\Android Studio\jbr"
)

where java >nul 2>&1
if errorlevel 1 (
  echo ERROR: Java was not found. Install Android Studio from
  echo https://developer.android.com/studio - it includes the JDK and
  echo the Android SDK - then run this again.
  pause
  exit /b 1
)

if not exist "%ANDROID_HOME%\platforms\android-35" (
  echo ERROR: Android SDK platform 35 not found in %ANDROID_HOME%.
  echo Open Android Studio -^> Settings -^> SDK Manager -^> install
  echo "Android 15 (API 35)" - then run this again.
  pause
  exit /b 1
)

if "%ISLAMICLIB_WEB_URL%"=="" set "ISLAMICLIB_WEB_URL=https://islamiclib.example"
echo Online Library site baked into the app: %ISLAMICLIB_WEB_URL%
echo To use your own domain instead, run:  set ISLAMICLIB_WEB_URL=https://your-domain
echo.

echo Building the APK (first build downloads Gradle + Media3)...
call gradlew.bat assembleDebug
if errorlevel 1 ( echo ERROR: Gradle build failed - see messages above. & pause & exit /b 1 )

copy /Y "app\build\outputs\apk\debug\app-debug.apk" "IslamicLib-debug.apk" >nul
echo.
echo ============================================================
echo  DONE! APK ready: %~dp0IslamicLib-debug.apk
echo  Copy it to your phone and tap it to install.
echo  The app opens as an offline player for the music already
echo  on your phone; use Online Library for the website.
echo ============================================================
start "" "%~dp0"
pause
