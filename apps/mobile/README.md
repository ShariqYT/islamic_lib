# IslamicLib Player for Android

A proper **offline nasheed player** (native Kotlin + Media3/ExoPlayer), not
just a website wrapper:

- Scans the **device music library** (MediaStore — internal storage + SD
  card) with each file's title, artist, album and length.
- Background playback via a MediaSessionService foreground service:
  lock-screen and notification controls, works with the screen off.
- Play/pause, seek, previous/next, shuffle, repeat, search — like a
  standard Android music player.
- **Online Library** button opens the IslamicLib website inside the app
  (streaming, sign-in, Qur'an, website-saved offline recordings).
- Appearance includes Graphite/Midnight/Light themes, translucent glass-like
  panels, softly raised controls and sparse particles in the visualizer while
  music is playing.

Full guide: [`docs/DESKTOP_AND_MOBILE_APPS.md`](../../docs/DESKTOP_AND_MOBILE_APPS.md).

**Easiest build (Windows):** install [Android Studio](https://developer.android.com/studio)
(install **Android 15 / API 35** in its SDK Manager), then double-click
[`build-apk.bat`](./build-apk.bat) — it leaves `IslamicLib-debug.apk` in this
folder. macOS/Linux: [`build-apk.sh`](./build-apk.sh). No local build at all:
[PWABuilder](https://www.pwabuilder.com) can package your deployed site as an
Android APK/AAB from the browser (see the docs) — that gives you the website
shell, not this native player.

Manual build (JDK 17 + Android SDK 35):

```bash
export ISLAMICLIB_WEB_URL=https://your-domain
./gradlew assembleDebug   # APK: app/build/outputs/apk/debug/app-debug.apk
./gradlew bundleRelease   # signed AAB for Google Play (needs keystore env vars, see docs)
```
