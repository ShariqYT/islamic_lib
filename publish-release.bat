@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Publish IslamicLib Release to GitHub (0 Actions Minutes)
cd /d "%~dp0"

echo ============================================================
echo  IslamicLib — Local Release Publisher (0 GitHub Actions mins)
echo  Uploads local Windows (.exe / .msi) and Android (.apk)
echo  installers from dist-releases\ directly to GitHub Releases.
echo ============================================================
echo.

set "VERSION=%~1"
if "%VERSION%"=="" set "VERSION=1.1.0"
set "VERSION=%VERSION:v=%"
set "TAG=v%VERSION%"

where gh >nul 2>nul
if errorlevel 1 (
  echo ERROR: GitHub CLI ^(gh^) not found on PATH.
  echo Install from https://cli.github.com and run: gh auth login
  pause
  exit /b 1
)

if not exist "dist-releases" mkdir "dist-releases"

echo Checking dist-releases\ for built installers...
set "FILES="
if exist "dist-releases\IslamicLib-Windows-Setup.exe" (
  echo   [FOUND] dist-releases\IslamicLib-Windows-Setup.exe
  set "FILES=!FILES! "dist-releases\IslamicLib-Windows-Setup.exe""
) else (
  echo   [INFO]  dist-releases\IslamicLib-Windows-Setup.exe not built yet ^(run apps\desktop\build-windows.bat^)
)

if exist "dist-releases\IslamicLib-Windows.msi" (
  echo   [FOUND] dist-releases\IslamicLib-Windows.msi
  set "FILES=!FILES! "dist-releases\IslamicLib-Windows.msi""
)

if exist "dist-releases\IslamicLib-Android-latest.apk" (
  echo   [FOUND] dist-releases\IslamicLib-Android-latest.apk
  set "FILES=!FILES! "dist-releases\IslamicLib-Android-latest.apk""
) else (
  if exist "apps\mobile-rn\android\app\build\outputs\apk\debug\app-debug.apk" (
    echo   [FOUND] Copying existing Android APK to dist-releases\IslamicLib-Android-latest.apk
    copy /Y "apps\mobile-rn\android\app\build\outputs\apk\debug\app-debug.apk" "dist-releases\IslamicLib-Android-latest.apk" >nul
    set "FILES=!FILES! "dist-releases\IslamicLib-Android-latest.apk""
  ) else (
    echo   [INFO]  dist-releases\IslamicLib-Android-latest.apk not built yet ^(run apps\mobile-rn\build-android-release.bat^)
  )
)

echo.
echo Updating public\releases\latest.json to %TAG%...
node -e "const fs=require('fs');const p='public/releases/latest.json';const j=fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):{};j.version='%VERSION%';j.tagName='%TAG%';j.name='IslamicLib %TAG% \u2014 Official Production Release (Windows & Android)';j.publishedAt=new Date().toISOString();fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n','utf8');"

echo.
echo Updating GitHub Repository About, Description, Homepage ^& Topics...
gh repo edit ShariqYT/islamic_lib --description "A calm, vocal-first Nasheed streaming platform, local lossless audio player, 114-surah Qur'an reader & daily worship companion for Web, Windows Desktop & Android." --homepage "https://islamiclib.vercel.app" --add-topic "islamic,nasheed,quran,audio-player,tauri,react-native,nextjs,typescript,equalizer,visualizer,prayer-times,android,windows,rust,expo,worship,muslim,quran-reader,offline-player,pwa" >nul 2>nul

set "NOTES_FILE=RELEASE_NOTES_v%VERSION%.md"
set "USE_GENERATED_NOTES="
if not exist "%NOTES_FILE%" (
  echo   [INFO]  %NOTES_FILE% not found - GitHub will generate the notes.
  set "USE_GENERATED_NOTES=1"
)

echo Creating / updating GitHub Release %TAG% on ShariqYT/islamic_lib...
gh release view "%TAG%" >nul 2>nul
if errorlevel 1 (
  echo   Creating %TAG%...
  if defined USE_GENERATED_NOTES (
    gh release create "%TAG%" !FILES! "public\releases\latest.json" --title "IslamicLib %TAG% - Official Production Release (Windows & Android)" --generate-notes --latest
  ) else (
    gh release create "%TAG%" !FILES! "public\releases\latest.json" --title "IslamicLib %TAG% - Official Production Release (Windows & Android)" --notes-file "!NOTES_FILE!" --latest
  )
) else (
  echo   %TAG% already exists - uploading installers...
  if not "!FILES!"=="" (
    gh release upload "%TAG%" !FILES! "public\releases\latest.json" --clobber
  ) else (
    gh release upload "%TAG%" "public\releases\latest.json" --clobber
  )
  if defined USE_GENERATED_NOTES (
    gh release edit "%TAG%" --latest >nul 2>nul
  ) else (
    gh release edit "%TAG%" --notes-file "!NOTES_FILE!" --latest >nul 2>nul
  )
)
if errorlevel 1 (
  echo.
  echo ERROR: Publishing %TAG% failed. Older releases were left untouched,
  echo        so existing downloads keep working. Fix the error above and re-run.
  pause
  exit /b 1
)

rem Older releases may only lose their binaries once the new tag really carries
rem them - a failed upload must never leave the project with zero downloads.
set "NEW_BINARY_COUNT="
for /f "usebackq delims=" %%N in (`gh release view "%TAG%" --json assets --jq "([.assets[].name | select(test(\\"\\.(apk|exe|msi)$\\"))] | length)"`) do set "NEW_BINARY_COUNT=%%N"
if not defined NEW_BINARY_COUNT set "NEW_BINARY_COUNT=0"

if "!NEW_BINARY_COUNT!"=="0" (
  echo.
  echo   [WARN] %TAG% carries no installers yet - older releases left intact.
  echo          Build them, drop them in dist-releases\ and re-run this script.
) else (
  echo.
  echo Removing stale installers from older releases ^(only %TAG% keeps binaries^)...
  for /f "usebackq delims=" %%T in (`gh release list --limit 100 --json tagName --jq ".[] | select(.tagName != \\"%TAG%\\") | .tagName"`) do (
    for /f "usebackq delims=" %%A in (`gh release view %%T --json assets --jq ".assets[] | select(.name | test(\\"\\.(apk|exe|msi|json)$\\")) | .name"`) do (
      echo   Removing %%A from %%T
      gh release delete-asset %%T %%A --yes >nul 2>nul
    )
  )
)

echo.
echo ============================================================
echo  SUCCESS! GitHub Release %TAG% is live with 0 Actions minutes.
echo  The website /app page and in-app "Check for updates" in
echo  Desktop and Android will now serve %TAG% automatically!
echo ============================================================
pause
endlocal
