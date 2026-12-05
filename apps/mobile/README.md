# IslamicLib Offline Player for Android

A native Kotlin + Media3/ExoPlayer player for audio already stored on the Android device. The app is intentionally **offline-only**: it does not embed the IslamicLib website, access an online catalog, or require an IslamicLib account or internet connection. The IslamicLib website remains a separate product and is not changed by this app.

## Features

- Reads device audio through Android MediaStore, with user-granted media permission.
- Plays audio with Media3/ExoPlayer and a MediaSessionService for background playback, lock-screen and notification controls.
- Search, sort, favorites, queue, shuffle, repeat, themes, and audio visualization.
- Local files remain on the device; no library information is uploaded.

## Build a debug APK on Windows

Install Android Studio and Android 15 / SDK Platform 35 from its SDK Manager. Then run `build-apk.bat` from this directory, or from the repository root use:

```powershell
.\apps\mobile\build-apk.bat
```

The installable debug APK is copied to `apps/mobile/IslamicLib-debug.apk`. For macOS/Linux, install JDK 17 and Android SDK Platform 35, then run `./build-apk.sh`.

## Release signing

Release signing is configured through environment variables (`ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`). Keep the keystore and passwords private and out of Git. See [`docs/DESKTOP_AND_MOBILE_APPS.md`](../../docs/DESKTOP_AND_MOBILE_APPS.md) for Gradle commands and release output paths.

## Verification status

Android Gradle compilation and device behavior have not been verified in this sandbox. Test local imports, permission handling, background playback, lock-screen and notification controls, headphones/Bluetooth, and process recreation on a real device before release.
