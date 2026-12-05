#!/usr/bin/env bash
# Build the IslamicLib Android debug APK on macOS/Linux.
# Needs: Node.js 22+, JDK 17, Android SDK platform 35 (e.g. via Android Studio).
set -euo pipefail
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "ERROR: Node.js not found. Install Node.js 22 LTS from https://nodejs.org"; exit 1; }
command -v java >/dev/null || { echo "ERROR: Java not found. Install JDK 17 (or Android Studio, which bundles one)."; exit 1; }

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
[ -d "$ANDROID_HOME/platforms/android-35" ] || ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
if [ ! -d "$ANDROID_HOME/platforms/android-35" ]; then
  echo "ERROR: Android SDK platform 35 not found under $ANDROID_HOME"
  echo "Install it via Android Studio > Settings > SDK Manager > Android 15 (API 35),"
  echo "or set ANDROID_HOME to your SDK path and run again."
  exit 1
fi

export ISLAMICLIB_WEB_URL="${ISLAMICLIB_WEB_URL:-https://islamiclib.example}"
echo "Site baked into the app: $ISLAMICLIB_WEB_URL"

npm install
npx cap sync android
(cd android && ./gradlew assembleDebug)
cp android/app/build/outputs/apk/debug/app-debug.apk ./IslamicLib-debug.apk
echo "DONE! APK ready: $(pwd)/IslamicLib-debug.apk"
