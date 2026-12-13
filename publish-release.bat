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
if "%VERSION%"=="" for /f "delims=" %%V in ('node -p "require('./apps/desktop/src-tauri/tauri.conf.json').version"') do set "VERSION=%%V"
set "VERSION=%VERSION:v=%"
set "TAG=v%VERSION%"

rem Create a new release tag at this checked-out commit, never implicitly on main.
for /f "delims=" %%C in ('git rev-parse HEAD') do set "TARGET_COMMIT=%%C"
if not defined TARGET_COMMIT ( echo ERROR: Could not determine the checked-out commit. & exit /b 1 )
echo Release tag target: %TARGET_COMMIT%
echo Ensure this commit is pushed before publishing.

where gh >nul 2>nul
if errorlevel 1 (
  echo ERROR: GitHub CLI ^(gh^) not found on PATH.
  echo Install from https://cli.github.com and run: gh auth login
  pause
  exit /b 1
)

if not exist "dist-releases" mkdir "dist-releases"

echo Checking installers and build versions for %TAG%...
node -e "const d=require('./apps/desktop/src-tauri/tauri.conf.json').version,m=require('./apps/mobile/src-tauri/tauri.conf.json').version,v=process.argv[1];if(d!==v||m!==v){console.error('ERROR: App configuration versions must match the release version.');process.exit(1)}" "%VERSION%" || exit /b 1
set "EXE=dist-releases\IslamicLib-Windows-Setup.exe"
set "MSI=dist-releases\IslamicLib-Windows.msi"
set "APK=dist-releases\IslamicLib-Tauri-Android-latest.apk"
for %%F in ("!EXE!" "!MSI!" "!APK!" "dist-releases\windows-build-version.txt" "dist-releases\tauri-android-build-version.txt") do (
  if not exist "%%~F" (
    echo ERROR: Missing %%~F. Build both platforms with the current scripts before publishing.
    exit /b 1
  )
)
set "WINDOWS_BUILT="
set "ANDROID_BUILT="
set /p WINDOWS_BUILT=<"dist-releases\windows-build-version.txt"
set /p ANDROID_BUILT=<"dist-releases\tauri-android-build-version.txt"
if not "!WINDOWS_BUILT!"=="!VERSION!" ( echo ERROR: Windows installer marker does not match %TAG%. Rebuild Windows. & exit /b 1 )
if not "!ANDROID_BUILT!"=="!VERSION!" ( echo ERROR: Android installer marker does not match %TAG%. Rebuild Android. & exit /b 1 )
set "VERSIONED_APK=dist-releases\IslamicLib-Tauri-Android-v%VERSION%-arm64.apk"
if not exist "!VERSIONED_APK!" ( echo ERROR: Missing versioned Tauri Android APK. Rebuild Android. & exit /b 1 )
set "FILES="!EXE!" "!MSI!" "!APK!" "!VERSIONED_APK!""
echo   Found default installer filenames with matching build markers.

set "NOTES_FILE=RELEASE_NOTES_v%VERSION%.md"
node scripts\check-release-notes.cjs "%VERSION%" || exit /b 1

echo.
echo Updating public\releases\latest.json to %TAG%...
node -e "const fs=require('fs');const p='public/releases/latest.json';const j=fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):{};j.version='%VERSION%';j.tagName='%TAG%';j.name='IslamicLib %TAG% \u2014 Official Production Release (Windows & Android)';j.publishedAt=new Date().toISOString();j.notes=fs.readFileSync('RELEASE_NOTES_v%VERSION%.md','utf8');j.windowsExeName='IslamicLib-Windows-Setup.exe';j.windowsMsiName='IslamicLib-Windows.msi';j.androidApkName='IslamicLib-Tauri-Android-latest.apk';fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n','utf8');" || exit /b 1

echo.
echo Updating GitHub Repository About, Description, Homepage ^& Topics...
gh repo edit ShariqYT/islamic_lib --description "A calm, vocal-first Nasheed streaming platform, local lossless audio player, 114-surah Qur'an reader & daily worship companion for Web, Windows Desktop & Android." --homepage "https://islamiclib.vercel.app" --add-topic "islamic,nasheed,quran,audio-player,tauri,react-native,nextjs,typescript,equalizer,visualizer,prayer-times,android,windows,rust,expo,worship,muslim,quran-reader,offline-player,pwa" >nul 2>nul

rem Snapshot before --clobber can delete/replace same-tag assets. Fail closed.
node scripts\snapshot-release-downloads.cjs
if errorlevel 1 (
  echo ERROR: Could not preserve download counts. Release assets were not replaced.
  exit /b 1
)

echo Creating / updating GitHub Release %TAG% on ShariqYT/islamic_lib...
gh release view "%TAG%" >nul 2>nul
if errorlevel 1 (
  echo   Creating %TAG%...
  gh release create "%TAG%" !FILES! "public\releases\latest.json" --title "IslamicLib %TAG% - Official Production Release (Windows & Android)" --notes-file "!NOTES_FILE!" --target "%TARGET_COMMIT%" --latest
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
  gh release edit "%TAG%" --notes-file "!NOTES_FILE!" --latest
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
node scripts\finalize-release.cjs "%TAG%"
if errorlevel 1 (
  echo ERROR: Finalization was not completed. Review the message and retry; some older assets may already have been removed.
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
