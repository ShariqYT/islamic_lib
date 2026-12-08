@echo off
setlocal EnableExtensions
rem ============================================================
rem  IslamicLib Player — Local Production Release APK build
rem  Uses 0 GitHub Actions minutes!
rem  Outputs: ..\..\dist-releases\IslamicLib-Android-latest.apk
rem ============================================================
cd /d "%~dp0"

rem Clean up any leftover X: subst mapping from earlier script version
subst X: /d >nul 2>nul

echo [1/5] Checking Node and JDK...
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

echo [3/5] Preparing native Android project...
if not exist "android\gradlew.bat" (
  echo     Running initial expo prebuild...
  call npx expo prebuild --platform android --no-install || exit /b 1
)

echo [4/5] Configuring short CMake object paths and staging dir...
node scripts\prepare-android-build.cjs || exit /b 1

echo sdk.dir=%ANDROID_HOME:\=/%>android\local.properties

rem Args: build-android-release.bat [arm64-v8a|x86_64|both]  (default: arm64-v8a)
rem ARMEABI may also be set in the environment, which is easier from PowerShell.
set "ARCH=%~1"
if "%ARCH%"=="" set "ARCH=%ARMEABI%"
if "%ARCH%"=="" set "ARCH=arm64-v8a"
if /I "%ARCH%"=="both" set "ARCH=arm64-v8a,x86_64"
if /I not "%ARCH%"=="arm64-v8a" if /I not "%ARCH%"=="x86_64" if /I not "%ARCH%"=="arm64-v8a,x86_64" (
  echo ERROR: unknown architecture "%ARCH%". Use arm64-v8a, x86_64 or both.
  exit /b 1
)

rem 0x5AF (ERROR_COMMITMENT_LIMIT) is Windows refusing a memory commit, not a
rem toolchain bug: each NDK clang++ instance commits ~1.5-2 GB, so two ABIs plus a
rem 4 GB Gradle daemon and Metro can exceed a default pagefile on a 16 GB machine.
rem Phones are arm64, x86_64 only serves emulators, and the Kotlin daemon can share
rem the Gradle heap instead of reserving a second one.
findstr /C:"org.gradle.vfs.watch=false" android\gradle.properties >nul 2>nul
if errorlevel 1 (
  echo.>>android\gradle.properties
  echo org.gradle.vfs.watch=false>>android\gradle.properties
)
rem Rewrite the memory lines on every run so an old 4 GB value cannot linger.
findstr /V /B /C:"org.gradle.jvmargs=" /C:"kotlin.daemon.jvmargs=" /C:"reactNativeArchitectures=" android\gradle.properties >"%TEMP%\il-gradle.properties"
copy /Y "%TEMP%\il-gradle.properties" android\gradle.properties >nul
echo org.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=512m>>android\gradle.properties
echo kotlin.daemon.jvmargs=-Xmx1536m>>android\gradle.properties
echo reactNativeArchitectures=%ARCH%>>android\gradle.properties

echo [5/5] Assembling standalone Release APK for %ARCH%...
if /I not "%ARCH%"=="arm64-v8a" echo     Tip: phones are all arm64-v8a; build "both" only when you need an emulator APK.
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
