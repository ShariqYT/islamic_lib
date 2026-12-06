#!/usr/bin/env bash
# Build the IslamicLib Player debug APK on macOS/Linux.
# Needs: JDK 17-23 and Android SDK platform 35 (Android 15).
set -euo pipefail
cd "$(dirname "$0")"

# Kotlin 2.0.21 cannot parse JDK 25 versions ("25.0.4.1" throws
# IllegalArgumentException). Find a compatible JDK 17-23.
java_major() { # prints the major version of $1/bin/java, or nothing
  "$1/bin/java" -version 2>&1 | awk -F'"' '/version/ {print $2}' | awk -F. '{print $1}'
}
usable() {
  local v; v="$(java_major "$1")" || return 1
  [ -n "$v" ] && [ "$v" -ge 17 ] 2>/dev/null && [ "$v" -le 23 ] 2>/dev/null
}

if [ -n "${ISLAMICLIB_JDK:-}" ] && [ -x "${ISLAMICLIB_JDK}/bin/java" ]; then
  JAVA_HOME="$ISLAMICLIB_JDK"
elif [ -n "${JAVA_HOME:-}" ] && usable "$JAVA_HOME"; then
  :
else
  JAVA_HOME=""
  for cand in \
    "/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
    "$HOME/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
    "/opt/android-studio/jbr" \
    "$HOME/Android/Sdk/../jbr" \
    "$HOME/.gradle/jdks"/* \
    /usr/lib/jvm/temurin-17-* \
    /usr/lib/jvm/temurin-21-* \
    /usr/lib/jvm/temurin-23-* \
    /usr/lib/jvm/java-17-* \
    /usr/lib/jvm/java-21-* \
    /usr/lib/jvm/default-java; do
    [ -d "$cand" ] || continue
    if [ -x "$cand/bin/java" ] && usable "$cand"; then JAVA_HOME="$cand"; break; fi
  done
fi
if [ -z "${JAVA_HOME:-}" ]; then
  echo "ERROR: no compatible JDK (17-23) found." >&2
  echo "Your Android Studio may bundle OpenJDK 25, which Kotlin cannot parse." >&2
  echo "Install Temurin JDK 17 from https://adoptium.net/temurin/releases/?version=17" >&2
  echo "then re-run, or set ISLAMICLIB_JDK to the JDK home." >&2
  exit 1
fi
export JAVA_HOME
export PATH="$JAVA_HOME/bin:$PATH"
echo "Using JDK: $JAVA_HOME ($(java_major "$JAVA_HOME"))"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
[ -d "$ANDROID_HOME/platforms/android-35" ] || ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
if [ ! -d "$ANDROID_HOME/platforms/android-35" ]; then
  echo "ERROR: Android SDK platform 35 not found under $ANDROID_HOME" >&2
  echo "Install it via Android Studio > Settings > SDK Manager > Android 15 (API 35)," >&2
  echo "or set ANDROID_HOME to your SDK path and run again." >&2
  exit 1
fi

./gradlew assembleDebug --stacktrace
cp app/build/outputs/apk/debug/app-debug.apk ./IslamicLib-debug.apk
echo "DONE! APK ready: $(pwd)/IslamicLib-debug.apk"
