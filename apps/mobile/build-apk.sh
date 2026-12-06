#!/usr/bin/env bash
# Build the IslamicLib Player debug APK on macOS/Linux (native Kotlin app).
# Needs: JDK 17 (or Android Studio's bundled JBR) and Android SDK platform 35.
set -euo pipefail
cd "$(dirname "$0")"

# Prefer Android Studio's bundled JBR: Gradle 8.11.1 does not run on the
# newest system JDKs, and the JBR is always a compatible pairing.
if [ -z "${JAVA_HOME:-}" ]; then
  for jbr in \
    "$HOME/Android/Sdk/../jbr" \
    "/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
    "/opt/android-studio/jbr" \
    "$HOME/Applications/Android Studio.app/Contents/jbr/Contents/Home"; do
    [ -x "$jbr/bin/java" ] && JAVA_HOME="$jbr" && break
  done
  export JAVA_HOME
fi
if [ -z "${JAVA_HOME:-}" ]; then
  command -v java >/dev/null || { echo "ERROR: Java not found. Install JDK 17 or Android Studio (which bundles one)."; exit 1; }
  echo "WARNING: using java from PATH ($(command -v java)); if the build fails with a Java/Gradle version error, set JAVA_HOME to JDK 17."
else
  echo "Using JDK: $JAVA_HOME"
fi

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
[ -d "$ANDROID_HOME/platforms/android-35" ] || ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
if [ ! -d "$ANDROID_HOME/platforms/android-35" ]; then
  echo "ERROR: Android SDK platform 35 not found under $ANDROID_HOME"
  echo "Install it via Android Studio > Settings > SDK Manager > Android 15 (API 35),"
  echo "or set ANDROID_HOME to your SDK path and run again."
  exit 1
fi

./gradlew assembleDebug --stacktrace
cp app/build/outputs/apk/debug/app-debug.apk ./IslamicLib-debug.apk
echo "DONE! APK ready: $(pwd)/IslamicLib-debug.apk"
