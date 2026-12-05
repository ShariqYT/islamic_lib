#!/usr/bin/env bash
# Build the IslamicLib Player debug APK on macOS/Linux (native Kotlin app).
# Needs: JDK 17 and Android SDK platform 35 (e.g. via Android Studio).
set -euo pipefail
cd "$(dirname "$0")"

command -v java >/dev/null || { echo "ERROR: Java not found. Install JDK 17 (or Android Studio, which bundles one)."; exit 1; }

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
[ -d "$ANDROID_HOME/platforms/android-35" ] || ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
if [ ! -d "$ANDROID_HOME/platforms/android-35" ]; then
  echo "ERROR: Android SDK platform 35 not found under $ANDROID_HOME"
  echo "Install it via Android Studio > Settings > SDK Manager > Android 15 (API 35),"
  echo "or set ANDROID_HOME to your SDK path and run again."
  exit 1
fi

if [ -z "${ISLAMICLIB_WEB_URL:-}" ]; then
  echo "ERROR: Set ISLAMICLIB_WEB_URL to your live IslamicLib HTTPS URL before building."
  echo "Example: export ISLAMICLIB_WEB_URL=https://your-domain"
  exit 1
fi
case "$ISLAMICLIB_WEB_URL" in
  https://*) ;;
  *) echo "ERROR: ISLAMICLIB_WEB_URL must start with https://"; exit 1 ;;
esac
if [ "$ISLAMICLIB_WEB_URL" = "https://islamiclib.example" ]; then
  echo "ERROR: Replace the example URL with your real deployed website URL."
  exit 1
fi
echo "IslamicLib website baked into the app: $ISLAMICLIB_WEB_URL"

./gradlew assembleDebug
cp app/build/outputs/apk/debug/app-debug.apk ./IslamicLib-debug.apk
echo "DONE! APK ready: $(pwd)/IslamicLib-debug.apk"
