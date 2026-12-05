@echo off
title Build IslamicLib for Windows
cd /d %~dp0

echo ============================================================
echo  IslamicLib - Build Windows installer (.exe)
echo  Only Node.js is needed (no Rust, no Visual Studio).
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo ERROR: Node.js was not found. Install Node.js 22 LTS from https://nodejs.org and run this again.
  pause
  exit /b 1
)

if "%ISLAMICLIB_WEB_URL%"=="" set "ISLAMICLIB_WEB_URL=https://islamiclib.example"
echo Site baked into the app: %ISLAMICLIB_WEB_URL%
echo To use your own domain instead, run:  set ISLAMICLIB_WEB_URL=https://your-domain
echo.

echo Installing dependencies (first run downloads Electron)...
call npm install
if errorlevel 1 ( echo ERROR: npm install failed. & pause & exit /b 1 )

echo.
echo Building the Windows installer...
call npm run build:win
if errorlevel 1 ( echo ERROR: build failed - see messages above. & pause & exit /b 1 )

echo.
echo ============================================================
echo  DONE! Installer is in: %~dp0release\
echo  IslamicLib-0.1.0-setup.exe
echo ============================================================
start "" "%~dp0release"
pause
