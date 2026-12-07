@echo off
setlocal EnableExtensions
rem ============================================================
rem  IslamicLib Player — Local Production Release APK build
rem  Uses 0 GitHub Actions minutes!
rem  Outputs: ..\..\dist-releases\IslamicLib-Android-latest.apk
rem ============================================================
set "ORIG_DIR=%~dp0"
if "%ORIG_DIR:~-1%"=="\" set "ORIG_DIR=%ORIG_DIR:~0,-1%"
cd /d "%ORIG_DIR%"

echo [1/6] Checking Node and JDK...
where node >nul 2>nul || (echo ERROR: node.exe not found on PATH.& exit /b 1)
where java >nul 2>nul || (echo WARN: java not found on PATH — Gradle needs JDK 17+.)

echo [2/6] Checking Android SDK...
if not defined ANDROID_HOME (
  if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
)
if not defined ANDROID_HOME (
  echo ERROR: set ANDROID_HOME to your Android SDK path, e.g. %LOCALAPPDATA%\Android\Sdk
  exit /b 1
)

echo [3/6] Mapping short path drive X: to bypass Windows 260-char MAX_PATH and spaces...
subst X: /d >nul 2>nul
subst X: "%ORIG_DIR%" || (echo ERROR: Could not map virtual drive X: via subst.& exit /b 1)
cd /d X:\

echo [4/6] Preparing native Android project on X:\...
if not exist "X:\android\gradlew.bat" (
  echo     Running initial expo prebuild...
  call npx expo prebuild --platform android --no-install || (cd /d "%ORIG_DIR%" & subst X: /d >nul 2>nul & exit /b 1)
)

echo [5/6] Restoring expo-modules-core prebuilt hash and configuring short CMake staging...
node -e "const fs=require('fs'),path=require('path');const mv2='node_modules/expo-modules-core/android/cmake/modulesV2.cmake';if(fs.existsSync(mv2)){fs.writeFileSync(mv2,'add_subdirectory(${EXPO_MODULES_V2_CPP_DIR} expo-modules-v2-build)\n');}const emBg='node_modules/expo-modules-core/android/build.gradle';if(fs.existsSync(emBg)){let s=fs.readFileSync(emBg,'utf8');if(!s.includes('stripConfigureDependsV2')){s=s.replace('it.into(expoModulesV2CppDir)','it.into(expoModulesV2CppDir)\n  it.doLast { stripConfigureDependsV2: def f = new File(expoModulesV2CppDir, \"CMakeLists.txt\"); if (f.exists()) f.text = f.text.replace(\"CONFIGURE_DEPENDS\", \"\") }');fs.writeFileSync(emBg,s);}}const appBg='android/app/build.gradle';if(fs.existsSync(appBg)){let s=fs.readFileSync(appBg,'utf8');if(!s.includes('buildStagingDirectory')){s=s.replace(/android\s*\{/,'android {\n    externalNativeBuild { cmake { buildStagingDirectory file(\"X:/.c\") } }');fs.writeFileSync(appBg,s);}}for(const p of ['X:/.c','android/app/.cxx','android/app/build/generated/autolinking','node_modules/expo-modules-core/android/.cxx','node_modules/expo-modules-core/android/build/expo-modules-v2-cpp']){if(fs.existsSync(p))fs.rmSync(p,{recursive:true,force:true});}"

echo sdk.dir=%ANDROID_HOME:\=/%>X:\android\local.properties
findstr /C:"org.gradle.vfs.watch=false" X:\android\gradle.properties >nul 2>nul
if errorlevel 1 (
  echo.>>X:\android\gradle.properties
  echo org.gradle.vfs.watch=false>>X:\android\gradle.properties
  echo org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=512m>>X:\android\gradle.properties
  echo reactNativeArchitectures=arm64-v8a,x86_64>>X:\android\gradle.properties
)

echo [6/6] Assembling standalone Release APK from X:\android...
cd /d X:\android
call gradlew.bat assembleRelease
set "BUILD_EXIT=%ERRORLEVEL%"

cd /d "%ORIG_DIR%"
if "%BUILD_EXIT%"=="0" (
  if not exist "%ORIG_DIR%\..\..\dist-releases" mkdir "%ORIG_DIR%\..\..\dist-releases"
  for %%F in ("%ORIG_DIR%\android\app\build\outputs\apk\release\*.apk") do (
    copy /Y "%%~fF" "%ORIG_DIR%\..\..\dist-releases\IslamicLib-Android-latest.apk" >nul
  )
  echo.
  echo ============================================================
  echo  DONE! Release APK copied to:
  echo    %ORIG_DIR%\..\..\dist-releases\IslamicLib-Android-latest.apk
  echo ============================================================
) else (
  echo.
  echo ERROR: Gradle assembleRelease exited with code %BUILD_EXIT%.
)

subst X: /d >nul 2>nul
exit /b %BUILD_EXIT%
