@echo off
title Build IslamicLib Android APK
cd /d %~dp0

echo ============================================================
echo  IslamicLib - Build Android APK
echo  Needs: Node.js 22+ and Android Studio (free, includes the
echo  Android SDK + a JDK): https://developer.android.com/studio
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js was not found. Install Node.js 22 LTS from https://nodejs.org and run this again.
  pause
  exit /b 1
)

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
echo Site baked into the app: %ISLAMICLIB_WEB_URL%
echo To use your own domain instead, run:  set ISLAMICLIB_WEB_URL=https://your-domain
echo.

echo Installing dependencies...
call npm install
if errorlevel 1 ( echo ERROR: npm install failed. & pause & exit /b 1 )

echo Syncing Capacitor with the site URL...
call npx cap sync android
if errorlevel 1 ( echo ERROR: Capacitor sync failed. & pause & exit /b 1 )

echo.
echo Building the APK (first build downloads Gradle + dependencies)...
cd android
call gradlew.bat assembleDebug
if errorlevel 1 ( echo ERROR: Gradle build failed - see messages above. & pause & exit /b 1 )
cd ..

copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "IslamicLib-debug.apk" >nul
echo.
echo ============================================================
echo  DONE! APK ready: %~dp0IslamicLib-debug.apk
echo  Copy it to your phone and tap it to install.
echo ============================================================
start "" "%~dp0"
pause
