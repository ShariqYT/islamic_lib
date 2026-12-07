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

echo [4/5] Configuring short CMake object paths (CMAKE_OBJECT_PATH_MAX) and staging dir...
node -e "const fs=require('fs'),path=require('path');const mv2='node_modules/expo-modules-core/android/cmake/modulesV2.cmake';if(fs.existsSync(mv2)){fs.writeFileSync(mv2,'add_subdirectory(${EXPO_MODULES_V2_CPP_DIR} expo-modules-v2-build)\n');}const emBg='node_modules/expo-modules-core/android/build.gradle';if(fs.existsSync(emBg)){let s=fs.readFileSync(emBg,'utf8');if(!s.includes('stripConfigureDependsV2')){s=s.replace('it.into(expoModulesV2CppDir)','it.into(expoModulesV2CppDir)\n  it.doLast { stripConfigureDependsV2: def f = new File(expoModulesV2CppDir, \"CMakeLists.txt\"); if (f.exists()) f.text = f.text.replace(\"CONFIGURE_DEPENDS\", \"\") }');fs.writeFileSync(emBg,s);}}const cmakeFiles=['node_modules/react-native/ReactAndroid/cmake-utils/ReactNative-application.cmake','node_modules/react-native-safe-area-context/android/src/main/jni/CMakeLists.txt','node_modules/react-native-screens/android/src/main/jni/CMakeLists.txt'];for(const cf of cmakeFiles){if(fs.existsSync(cf)){let s=fs.readFileSync(cf,'utf8');s=s.replace(/CONFIGURE_DEPENDS/g,'');if(!s.includes('CMAKE_OBJECT_PATH_MAX')){s='set(CMAKE_OBJECT_PATH_MAX 170)\n'+s;}fs.writeFileSync(cf,s);}}const driveRoot=path.parse(process.cwd()).root.replace(/\\\\/g,'/');const shortStage=driveRoot+'il-cxx';const appBg='android/app/build.gradle';if(fs.existsSync(appBg)){let s=fs.readFileSync(appBg,'utf8');s=s.replace(/externalNativeBuild\s*\{\s*cmake\s*\{\s*buildStagingDirectory[^\}]*\}\s*\}/g,'');s=s.replace(/android\s*\{/,'android {\n    externalNativeBuild { cmake { buildStagingDirectory file(\"'+shortStage+'\") } }');fs.writeFileSync(appBg,s);}for(const p of [shortStage,'android/app/.cxx','android/app/build/generated/autolinking','node_modules/expo-modules-core/android/.cxx','node_modules/expo-modules-core/android/build/expo-modules-v2-cpp']){if(fs.existsSync(p))fs.rmSync(p,{recursive:true,force:true});}"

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
