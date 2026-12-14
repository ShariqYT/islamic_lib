@echo off
setlocal EnableExtensions DisableDelayedExpansion
rem The helper loads or securely saves the existing signing key once per Windows user.
if /i "%~1"=="--signing-ready" goto :signing_ready
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\android-signing-setup.ps1" "%~f0"
exit /b %ERRORLEVEL%
:signing_ready
set "ISLAMICLIB_RELEASE_GRADLE_ACTIVE="
rem Build the active Android app.
rem Only stage a freshly built, aligned, verified APK signed with the user's key.
cd /d "%~dp0"

echo IslamicLib Tauri Android - ARM64 release build
echo.

where node >nul 2>nul || (echo ERROR: Node.js is required.& exit /b 1)
for /f "delims=" %%V in ('node -p "require('./src-tauri/tauri.conf.json').version"') do set "APP_VERSION=%%V"
if not defined APP_VERSION (echo ERROR: Could not read the Tauri app version.& exit /b 1)
where npm >nul 2>nul || (echo ERROR: npm is required.& exit /b 1)
where cargo >nul 2>nul || (echo ERROR: Rust and cargo are required.& exit /b 1)
where rustup >nul 2>nul || (echo ERROR: rustup is required.& exit /b 1)
where java >nul 2>nul || (echo ERROR: Java is required on PATH.& exit /b 1)
if not defined ANDROID_HOME if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
if not defined ANDROID_HOME (echo ERROR: Set ANDROID_HOME to the Android SDK.& exit /b 1)
if not exist "%ANDROID_HOME%\build-tools" (echo ERROR: Android SDK build-tools not found.& exit /b 1)

rem The helper keeps encrypted credentials outside the repository and passes them only to this process.
rem The key must be chosen by the app owner; this script never creates a key.
node "%~dp0scripts\check-android-signing.cjs"
if errorlevel 1 exit /b 1
if not defined ISLAMICLIB_ANDROID_KEY_PASSWORD set "ISLAMICLIB_ANDROID_KEY_PASSWORD=%ISLAMICLIB_ANDROID_STORE_PASSWORD%"

set "BUILD_TOOLS="
for /f "delims=" %%V in ('dir /b /ad /o-n "%ANDROID_HOME%\build-tools" 2^>nul') do if not defined BUILD_TOOLS if exist "%ANDROID_HOME%\build-tools\%%V\apksigner.bat" if exist "%ANDROID_HOME%\build-tools\%%V\zipalign.exe" set "BUILD_TOOLS=%ANDROID_HOME%\build-tools\%%V"
if not defined BUILD_TOOLS (echo ERROR: Android build-tools with apksigner and zipalign not found.& exit /b 1)
echo Using Android build tools: %BUILD_TOOLS%

set "OUT=%~dp0..\..\dist-releases"
set "APK_DIR=%~dp0src-tauri\gen\android\app\build\outputs\apk\universal\release"
set "UNSIGNED=%APK_DIR%\app-universal-release-unsigned.apk"
set "ALIGNED=%TEMP%\islamiclib-tauri-%RANDOM%-%RANDOM%-aligned.apk"
set "SIGNED=%TEMP%\islamiclib-tauri-%RANDOM%-%RANDOM%-signed.apk"
if exist "%ALIGNED%" (echo ERROR: Temporary file already exists.& exit /b 1)
if exist "%SIGNED%" (echo ERROR: Temporary file already exists.& exit /b 1)

echo [1/6] Installing locked dependencies and running frontend checks...
call npm ci || goto :fail
call npm run build || goto :fail
call npx vitest run || goto :fail

echo [2/6] Checking the Rust Android target...
pushd "%~dp0src-tauri" || goto :fail
node "%~dp0scripts\check-android-target.cjs"
set "TARGET_CHECK=%ERRORLEVEL%"
popd
if not "%TARGET_CHECK%"=="0" goto :fail

rem Isolate Gradle daemons from other projects and avoid persistent Gradle/Kotlin daemons.
rem The dedicated cache is reused; --stop below affects only this build's Gradle home.
set "GRADLE_USER_HOME=%LOCALAPPDATA%\IslamicLib\android-release-gradle"
set "ISLAMICLIB_RELEASE_GRADLE_ACTIVE=1"
set "GRADLE_OPTS=%GRADLE_OPTS% -Dorg.gradle.daemon=false -Dorg.gradle.project.kotlin.compiler.execution.strategy=in-process"

echo [3/6] Preparing the Tauri Android project and IslamicLib icons...
if not exist "src-tauri\gen\android\gradlew.bat" call npm run android:init || goto :fail
call npm run android:icons || goto :fail

echo [4/6] Building a fresh ARM64 release APK...
rem Remove only generated APKs in this output folder to prevent staging a stale file.
if exist "%APK_DIR%\*.apk" del /q "%APK_DIR%\*.apk" || goto :fail
call npm run android:apk:release || goto :fail
if not exist "%UNSIGNED%" (
  echo ERROR: Expected unsigned APK not found: %UNSIGNED%
  echo If Gradle release signing is configured, remove that configuration or sign and verify its output separately.
  goto :fail
)

echo [5/6] Aligning, signing and verifying the release APK...
"%BUILD_TOOLS%\zipalign.exe" -P 16 -f 4 "%UNSIGNED%" "%ALIGNED%" || goto :fail
call "%BUILD_TOOLS%\apksigner.bat" sign --ks "%ISLAMICLIB_ANDROID_KEYSTORE%" --ks-key-alias "%ISLAMICLIB_ANDROID_KEY_ALIAS%" --ks-pass env:ISLAMICLIB_ANDROID_STORE_PASSWORD --key-pass env:ISLAMICLIB_ANDROID_KEY_PASSWORD --out "%SIGNED%" "%ALIGNED%" || goto :fail
call "%BUILD_TOOLS%\apksigner.bat" verify --verbose --print-certs "%SIGNED%" || goto :fail
"%BUILD_TOOLS%\zipalign.exe" -c -P 16 4 "%SIGNED%" || goto :fail

echo [6/6] Staging the verified Tauri APK...
if not exist "%OUT%" mkdir "%OUT%" || goto :fail
rem Preserve legacy release filenames and their markers.
copy /Y "%SIGNED%" "%OUT%\IslamicLib-Tauri-Android-v%APP_VERSION%-arm64.apk" >nul || goto :fail
copy /Y "%SIGNED%" "%OUT%\IslamicLib-Tauri-Android-latest.apk" >nul || goto :fail
>"%OUT%\tauri-android-build-version.txt" echo %APP_VERSION%
if errorlevel 1 goto :fail
if exist "%ALIGNED%" del /q "%ALIGNED%" >nul 2>nul
if exist "%SIGNED%" del /q "%SIGNED%" >nul 2>nul
echo.
echo Signed APK assets for GitHub release v%APP_VERSION%:
echo   %OUT%\IslamicLib-Tauri-Android-v%APP_VERSION%-arm64.apk
echo   %OUT%\IslamicLib-Tauri-Android-latest.apk
echo This APK installs separately from the legacy Android app.
call :stop_gradle
exit /b 0

:fail
call :stop_gradle
if exist "%ALIGNED%" del /q "%ALIGNED%" >nul 2>nul
if exist "%SIGNED%" del /q "%SIGNED%" >nul 2>nul
echo ERROR: Build or verification failed. No new APK was staged.
exit /b 1

:stop_gradle
if not defined ISLAMICLIB_RELEASE_GRADLE_ACTIVE exit /b 0
if not exist "%~dp0src-tauri\gen\android\gradlew.bat" exit /b 0
echo Stopping this app's Gradle daemons...
pushd "%~dp0src-tauri\gen\android" || (echo WARNING: Could not enter Android project to stop Gradle.& exit /b 0)
call gradlew.bat --stop
if errorlevel 1 echo WARNING: Gradle daemon cleanup failed. Other Java applications were not stopped.
popd
exit /b 0
