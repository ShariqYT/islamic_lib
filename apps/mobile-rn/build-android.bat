@echo off
setlocal EnableExtensions
rem ============================================================
rem  IslamicLib Player — one-click local Android build (debug APK)
rem  Mirrors the Kotlin app's build-apk.bat workflow.
rem  Produces android\app\build\outputs\apk\debug\app-debug.apk
rem ============================================================
cd /d "%~dp0"

echo [1/5] Checking Node...
where node >nul 2>nul || (echo ERROR: node.exe not found on PATH. Install Node LTS from nodejs.org and re-run.& exit /b 1)
for /f "delims=" %%v in ('node --version') do echo     node %%v
where java >nul 2>nul && (for /f "delims=" %%v in ('java -version 2^>^&1 ^| findstr /i version') do echo     %%v) || echo     WARN: java not found on PATH — Gradle needs a JDK (Temurin 17+).

rem A stale node_modules fails deep inside Gradle (the createDebugExpoConfig task
rem resolves the config plugins in app.json), with a message that blames the plugin
rem and not the missing install. Fail here instead, in one second.
node scripts\verify-deps.cjs || exit /b 1

echo [2/5] Checking Android SDK...
if not defined ANDROID_HOME (
  if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
)
if defined ANDROID_HOME (echo     ANDROID_HOME=%ANDROID_HOME%) else (echo     ERROR: set ANDROID_HOME to your Android SDK path, e.g. %LOCALAPPDATA%\Android\Sdk& exit /b 1)

echo [3/5] Stopping Gradle daemons (a stale daemon without node on PATH breaks the build)...
where gradlew.bat >nul 2>nul && call gradlew.bat --stop >nul 2>nul
if exist android\gradlew.bat call android\gradlew.bat --stop >nul 2>nul
echo     done

echo [4/5] Resolving app entry (same command Gradle uses during configuration)...
node -e "require('expo/scripts/resolveAppEntry')" "%CD%" android absolute || (echo ERROR: the entry resolver printed nothing — Gradle would fail with "Cannot convert '' to File". Reinstall node / check NODE_OPTIONS.& exit /b 1)

echo [5/5] Prebuilding + assembling debug APK...
call npx expo prebuild --platform android --no-install --clean || exit /b 1
echo sdk.dir=%ANDROID_HOME:\=/%>android\local.properties
rem Gradle's native file watcher dies with std::bad_alloc on big trees
rem (node_modules) — disable VFS watching; bump the daemon heap.
rem Later lines win in gradle.properties, so these override the template.
rem Redirects go before `echo`: a trailing digit glued to >> is read as a stream
rem handle ("x86_64>>" becomes handle 4), so the line silently lands mangled or absent.
echo.>>android\gradle.properties
>>"android\gradle.properties" echo Local build overrides from build-android.bat
>>"android\gradle.properties" echo org.gradle.vfs.watch=false
>>"android\gradle.properties" echo org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=512m
rem MuMu Player 12 is x86_64 - build only that ABI to skip 3x native compile.
rem For a physical phone, change to: reactNativeArchitectures=arm64-v8a
>>"android\gradle.properties" echo reactNativeArchitectures=x86_64
echo     patched android\gradle.properties (vfs.watch=false, 4 GB heap, x86_64 only)
cd android
call gradlew.bat assembleDebug || exit /b 1
cd ..

echo.
echo Done. APK: %~dp0android\app\build\outputs\apk\debug\app-debug.apk
echo Install on MuMu:  adb connect 127.0.0.1:7555 ^&^& adb install -r "%~dp0android\app\build\outputs\apk\debug\app-debug.apk"
endlocal
