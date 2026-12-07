@echo off
setlocal EnableExtensions
rem ============================================================
rem  IslamicLib Player — Local Production Release APK build
rem  Uses 0 GitHub Actions minutes!
rem  Outputs: ..\..\dist-releases\IslamicLib-Android-latest.apk
rem ============================================================
cd /d "%~dp0"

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
) else (
  echo     Reusing existing android\ directory for fast incremental build...
)

echo [4/5] Applying Windows CMake/Ninja dirty-manifest fix and gradle.properties...
node -e "const fs=require('fs'),path=require('path');function walk(d){if(!fs.existsSync(d))return;for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory()){if(e.name==='.cxx'){fs.rmSync(p,{recursive:true,force:true});continue;}walk(p);}else if(e.name==='CMakeLists.txt'||e.name.endsWith('.cmake')){const s=fs.readFileSync(p,'utf8');if(s.includes('CONFIGURE_DEPENDS'))fs.writeFileSync(p,s.replace(/CONFIGURE_DEPENDS/g,''));}}}walk('node_modules');const mv2='node_modules/expo-modules-core/android/cmake/modulesV2.cmake';if(fs.existsSync(mv2)){fs.writeFileSync(mv2,'if (EXISTS \"${EXPO_MODULES_V2_CPP_DIR}/CMakeLists.txt\")\n  file(READ \"${EXPO_MODULES_V2_CPP_DIR}/CMakeLists.txt\" _v2_cmake)\n  string(REPLACE \"CONFIGURE_DEPENDS\" \"\" _v2_cmake \"${_v2_cmake}\")\n  file(WRITE \"${EXPO_MODULES_V2_CPP_DIR}/CMakeLists.txt\" \"${_v2_cmake}\")\nendif ()\nadd_subdirectory(${EXPO_MODULES_V2_CPP_DIR} expo-modules-v2-build)\n');}"

echo sdk.dir=%ANDROID_HOME:\=/%>android\local.properties
findstr /C:"org.gradle.vfs.watch=false" android\gradle.properties >nul 2>nul
if errorlevel 1 (
  echo.>>android\gradle.properties
  echo org.gradle.vfs.watch=false>>android\gradle.properties
  echo org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=512m>>android\gradle.properties
  echo reactNativeArchitectures=arm64-v8a,x86_64>>android\gradle.properties
)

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
