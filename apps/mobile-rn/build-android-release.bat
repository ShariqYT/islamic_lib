@echo off
setlocal EnableExtensions
rem ============================================================
rem  IslamicLib Player — Local Production Release APK build
rem  Uses 0 GitHub Actions minutes!
rem  Outputs: ..\..\dist-releases\IslamicLib-Android-latest.apk
rem ============================================================
cd /d "%~dp0"

rem Invalidate the old build marker before starting, so a failed build cannot be published as new.
if not exist "%~dp0..\..\dist-releases" mkdir "%~dp0..\..\dist-releases"
if exist "%~dp0..\..\dist-releases\android-build-version.txt" del "%~dp0..\..\dist-releases\android-build-version.txt"
if exist "%~dp0..\..\dist-releases\android-build-version.txt" ( echo ERROR: Could not clear the Android build marker. & exit /b 1 )

rem Clean up any leftover X: subst mapping from earlier script version
subst X: /d >nul 2>nul

echo [1/6] Checking Node and JDK...
where node >nul 2>nul || (echo ERROR: node.exe not found on PATH.& exit /b 1)
where java >nul 2>nul || (echo WARN: java not found on PATH — Gradle needs JDK 17+.)

rem A stale node_modules fails deep inside Gradle (config plugins in app.json are
rem resolved by the createReleaseExpoConfig task), three minutes in, with a message
rem that blames the plugin and not the missing install. Fail here instead.
echo [2/6] Verifying node_modules matches package.json...
node scripts\verify-deps.cjs || exit /b 1

echo [3/6] Checking Android SDK...
if not defined ANDROID_HOME (
  if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
)
if not defined ANDROID_HOME (
  echo ERROR: set ANDROID_HOME to your Android SDK path, e.g. %LOCALAPPDATA%\Android\Sdk
  exit /b 1
)

echo [4/6] Preparing native Android project...
if not exist "android\gradlew.bat" (
  echo     Running initial expo prebuild...
  call npx expo prebuild --platform android --no-install || exit /b 1
)

rem An existing native project can retain an older version after app.json changes.
node scripts\verify-native-version.cjs || exit /b 1

echo [5/6] Configuring short CMake object paths and staging dir...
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
rem toolchain bug: every NDK clang++ instance commits a gigabyte or two, and this
rem must fit in RAM + pagefile together with everything else on the machine.
rem
rem Budget is derived from installed RAM: each architecture adds a C++ compile
rem wave, and the bundler (Metro, a Node child of the Gradle daemon) runs at the
rem same time. A fixed 4 GB heap on an 8 GB laptop is what killed the build.
for /f %%R in ('powershell -NoProfile -Command "[math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB)" 2^>nul') do set "RAM_GB=%%R"
echo %RAM_GB%| findstr /R /X "[0-9][0-9]*" >nul || set "RAM_GB=8"

if %RAM_GB% LEQ 8 (
  rem 8 GB: one compile wave at a time, no parallel workers, Metro on a small heap.
  set "GRADLE_XMX=2560m"
  set "METASPACE=512m"
  set "KOTLIN_XMX=1024m"
  set "WORKERS=1"
  set "METRO_XMX=2048"
) else if %RAM_GB% LEQ 16 (
  set "GRADLE_XMX=3072m"
  set "METASPACE=512m"
  set "KOTLIN_XMX=1536m"
  set "WORKERS=2"
  set "METRO_XMX=3072"
) else (
  set "GRADLE_XMX=4096m"
  set "METASPACE=768m"
  set "KOTLIN_XMX=2048m"
  set "WORKERS=4"
  set "METRO_XMX=4096"
)

if %RAM_GB% LEQ 8 if /I "%ARCH%"=="arm64-v8a,x86_64" (
  rem Two compile waves on 8 GB is exactly what produced the commitment limit.
  if defined ALLOW_BOTH_ABIS (
    echo    [INFO] %RAM_GB% GB RAM with two architectures - continuing because ALLOW_BOTH_ABIS is set.
  ) else (
    echo    [WARN] %RAM_GB% GB RAM with two architectures is what caused the 0x5AF crash.
    echo           Building arm64-v8a only. Override with: set ALLOW_BOTH_ABIS=1
    set "ARCH=arm64-v8a"
  )
)
echo    Memory budget for %RAM_GB% GB RAM: Gradle %GRADLE_XMX%, Kotlin %KOTLIN_XMX%, %WORKERS% worker^(s^), Metro %METRO_XMX%m
echo    Tip: close Chrome, Teams, Docker Desktop and Android Studio before building.

findstr /C:"org.gradle.vfs.watch=false" android\gradle.properties >nul 2>nul
if errorlevel 1 (
  echo.>>android\gradle.properties
  >>"android\gradle.properties" echo org.gradle.vfs.watch=false
)
rem Rewrite the memory lines on every run so an old 4 GB value cannot linger.
findstr /V /B /C:"org.gradle.jvmargs=" /C:"kotlin.daemon.jvmargs=" /C:"reactNativeArchitectures=" /C:"org.gradle.workers.max=" android\gradle.properties >"%TEMP%\il-gradle.properties"
copy /Y "%TEMP%\il-gradle.properties" android\gradle.properties >nul
rem Redirect-first form on purpose: `echo ...=%WORKERS%>>file` makes cmd read a
rem value of "1" (or "2") as a stream handle, so the line is written empty and Gradle
rem fails with "Value '' given for org.gradle.workers.max". Putting the redirect
rem first removes the ambiguity for every value, including bare digits.
>>"android\gradle.properties" echo org.gradle.jvmargs=-Xmx%GRADLE_XMX% -XX:MaxMetaspaceSize=%METASPACE%
>>"android\gradle.properties" echo kotlin.daemon.jvmargs=-Xmx%KOTLIN_XMX%
>>"android\gradle.properties" echo org.gradle.workers.max=%WORKERS%
>>"android\gradle.properties" echo reactNativeArchitectures=%ARCH%

rem Fail loudly here rather than with a Gradle parse error three layers down.
findstr /R /X /C:"org.gradle.workers.max=[1-9][0-9]*" android\gradle.properties >nul
if errorlevel 1 (
  echo ERROR: could not write org.gradle.workers.max to android\gradle.properties.
  exit /b 1
)

rem Metro is started by the Gradle bundling task as a plain node process and would
rem otherwise inherit a default heap and compete with the compilers for commit.
if defined NODE_OPTIONS (
  set "NODE_OPTIONS=%NODE_OPTIONS% --max-old-space-size=%METRO_XMX%"
) else (
  set "NODE_OPTIONS=--max-old-space-size=%METRO_XMX%"
)

echo [6/6] Assembling standalone Release APK for %ARCH%...
if /I not "%ARCH%"=="arm64-v8a" echo     Tip: phones are all arm64-v8a; build "both" only when you need an emulator APK.
cd android
call gradlew.bat assembleRelease || exit /b 1
cd ..

rem Stage the successful build with a stable filename and record its verified version.
for /f "delims=" %%V in ('node -p "require('./app.json').expo.version"') do set "VERSION=%%V"
if not defined VERSION ( echo ERROR: Could not read Android version. & exit /b 1 )
set "APK=%~dp0android\app\build\outputs\apk\release\app-release.apk"
if not exist "%APK%" ( echo ERROR: Expected release APK not found: %APK% & exit /b 1 )
if not exist "%~dp0..\..\dist-releases" mkdir "%~dp0..\..\dist-releases"
copy /Y "%APK%" "%~dp0..\..\dist-releases\IslamicLib-Android-latest.apk" >nul || exit /b 1
>"%~dp0..\..\dist-releases\android-build-version.txt" echo %VERSION% || exit /b 1

echo.
echo ============================================================
echo  DONE! Release APK copied to:
echo    %~dp0..\..\dist-releases\IslamicLib-Android-latest.apk
echo  This filename is overwritten by each successful build.
echo ============================================================
endlocal
