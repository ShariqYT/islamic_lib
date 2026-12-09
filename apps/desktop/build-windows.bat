@echo off
setlocal EnableExtensions
title Build IslamicLib for Windows (Tauri)
cd /d %~dp0

echo ============================================================
echo  IslamicLib - Build Windows installer (Tauri 2)
echo  Needs: Node.js 22 LTS + Rust (stable).
echo  Tauri uses the WebView2 runtime already built into
echo  Windows 10/11, so the installer is only a few MB.
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js was not found. Install Node.js 22 LTS from https://nodejs.org and run this again.
  pause
  exit /b 1
)

where cargo >nul 2>&1
if errorlevel 1 (
  echo ERROR: Rust was not found. Install it from https://rustup.rs
  echo ^(choose the default stable toolchain^), close and reopen this
  echo window, then run this script again.
  pause
  exit /b 1
)

echo Installing dependencies (first run downloads the Tauri CLI)...
call npm install
if errorlevel 1 ( echo ERROR: npm install failed. & pause & exit /b 1 )

echo.
echo Building the Windows installers (.exe NSIS + .msi)...
call npm run build
if errorlevel 1 ( echo ERROR: build failed - see messages above. & pause & exit /b 1 )

rem Preserve Tauri's versioned bundle names and reject stale other-version builds.
for /f "delims=" %%V in ('node -p "require('./src-tauri/tauri.conf.json').version"') do set "VERSION=%%V"
if not defined VERSION ( echo ERROR: Could not read desktop version. & exit /b 1 )
set "NSIS=%~dp0src-tauri\target\release\bundle\nsis\IslamicLib_%VERSION%_x64-setup.exe"
set "MSI=%~dp0src-tauri\target\release\bundle\msi\IslamicLib_%VERSION%_x64_en-US.msi"
if not exist "%NSIS%" ( echo ERROR: Expected NSIS bundle not found: %NSIS% & exit /b 1 )
if not exist "%MSI%" ( echo ERROR: Expected MSI bundle not found: %MSI% & exit /b 1 )
if not exist "%~dp0..\..\dist-releases" mkdir "%~dp0..\..\dist-releases"
copy /Y "%NSIS%" "%~dp0..\..\dist-releases\IslamicLib_%VERSION%_x64-setup.exe" >nul || exit /b 1
copy /Y "%MSI%" "%~dp0..\..\dist-releases\IslamicLib_%VERSION%_x64_en-US.msi" >nul || exit /b 1

echo.
echo ============================================================
echo  DONE! Installers copied to:
echo    %~dp0..\..\dist-releases\IslamicLib_%VERSION%_x64-setup.exe
echo    %~dp0..\..\dist-releases\IslamicLib_%VERSION%_x64_en-US.msi
echo  Previous unversioned files, if present, were not removed.
echo ============================================================
start "" "%~dp0src-tauri\target\release\bundle"
pause
endlocal
