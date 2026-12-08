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
  echo   [INFO]  dist-releases\IslamicLib-Android-latest.apk not built yet ^(run apps\mobile-rn\build-android-release.bat^)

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
  if errorlevel 1 (
    echo ERROR: Asset upload failed. Older releases left untouched.
    exit /b 1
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

rem Verify this really is the latest release with all three installers and latest.json before
rem deleting any previous release assets. The helper fails closed on API errors.
node scripts\prune-release-assets.cjs "%TAG%"
if errorlevel 1 (
  echo ERROR: Cleanup was not completed. Check the message above before retrying.
  exit /b 1
)

echo.
echo ============================================================
echo  SUCCESS! GitHub Release %TAG% is live with 0 Actions minutes.
echo  The website /app page and in-app "Check for updates" in
echo  Desktop and Android will now serve %TAG% automatically!
echo ============================================================
pause
endlocal
