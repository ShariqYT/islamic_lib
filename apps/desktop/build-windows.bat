@echo off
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

if "%ISLAMICLIB_WEB_URL%"=="" set "ISLAMICLIB_WEB_URL=https://islamiclib.example"
echo Site baked into the app: %ISLAMICLIB_WEB_URL%
echo To use your own domain instead, run:  set ISLAMICLIB_WEB_URL=https://your-domain
echo.

echo Installing dependencies (first run downloads the Tauri CLI)...
call npm install
if errorlevel 1 ( echo ERROR: npm install failed. & pause & exit /b 1 )

echo.
echo Building the Windows installers (first build compiles Rust - be patient)...
call npm run build
if errorlevel 1 ( echo ERROR: build failed - see messages above. & pause & exit /b 1 )

echo.
echo ============================================================
echo  DONE! Installers are in:
echo  %~dp0src-tauri\target\release\bundle\nsis\
echo  %~dp0src-tauri\target\release\bundle\msi\
echo ============================================================
start "" "%~dp0src-tauri\target\release\bundle"
pause
