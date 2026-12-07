@echo off
setlocal EnableExtensions
rem ============================================================
rem  IslamicLib Player — Local Production Release APK build
rem  Uses 0 GitHub Actions minutes!
rem  Outputs: ..\..\dist-releases\IslamicLib-Android-latest.apk
rem ============================================================
cd /d "%~dp0"

echo [1/5] Checking Node & JDK...
where node >nul 2>nul || (echo ERROR: node.exe not found on PATH.& exit /b 1)
where java >nul 2>nul || (echo WARN: java not found on PATH — Gradle needs JDK 17+.)

echo [2/5] Checking Android SDK...
if not defined ANDROID_HOME (
  if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
)
if not defined ANDROID_HOME (
  echo ERROR: set ANDROID_HOME to your Android SDK path, e.g. %LOCALAPPDATA%\Android\Sdk
  exit /b 1
)

echo [3/5] Stopping stale Gradle daemons...
if exist android\gradlew.bat call android\gradlew.bat --stop >nul 2>nul

echo [4/5] Prebuilding native Android project...
call npx expo prebuild --platform android --no-install --clean || exit /b 1
echo sdk.dir=%ANDROID_HOME:\=/%>android\local.properties
echo.>>android\gradle.properties
echo org.gradle.vfs.watch=false>>android\gradle.properties
echo org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=512m>>android\gradle.properties
echo reactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64>>android\gradle.properties

echo [5/5] Assembling standalone Release APK...
cd android
call gradlew.bat assembleRelease || exit /b 1
cd ..

if not exist "%~dp0..\..\dist-releases" mkdir "%~dp0..\..\dist-releases"
for %%F in ("%~dp0android\app\build\outputs\apk\release\*.apk") do (
  copy /Y "%%~fF" "%~dp0..\..\dist-releases\IslamicLib-Android-latest.apk" >nul
)

echo.
echo ============================================================
echo  DONE! Release APK copied to:
echo    %~dp0..\..\dist-releases\IslamicLib-Android-latest.apk
echo ============================================================
endlocal
