# IslamicLib Android — Tauri 2

This is a **work-in-progress migration**, separate from `apps/mobile-rn` and the Windows app. It is not a feature-complete replacement. The Android application ID is currently `app.islamiclib.mobile` so it can be installed alongside the existing React Native app (`app.islamiclib.player`); it does not migrate existing app data or replace the published app.

## What is implemented

- Android-oriented React/Vite interface, adaptive layout and reduced-motion support. The Android WebView suppresses page zoom, non-input text selection, context menus and overscroll where supported; text fields retain editing and selection. This behavior needs real-device and accessibility verification. Tauri still renders the interface in Android WebView; it is not a native-widget UI.
- Public catalog search, session-only account sign-in and catalog streaming are implemented through narrow Rust commands. The account session is held in memory; it is not restored after closing the app. Streaming currently accepts standard Cloudflare R2 media hosts only. Android compilation and device playback have not been verified.
- Bundled surah index; reader reuses the desktop Qur'an service, translations, verse recitation, tafsir and reading plans. Bookmarks and plan progress are stored locally. Chapters are fetched on demand. Recitation requires network access and Android device verification.
- Prayer calculations, Qibla bearing, Hijri dates, prayer guides and supplications use the desktop resources directly. The bearing is not a live compass. Prayer calculations are estimates; check local times.
- The Android Media3 plugin is wired for Qur’an recitation, catalog streams and app-private downloaded recordings; it falls back to WebView playback when unavailable. The integration is uncompiled and unverified on Android. Queue advancement depends on the WebView being active; imported recordings do not use the native service.
- Permitted catalog downloads are saved to app-private storage for offline playback and removal; download permission is checked by the server. This implementation and its Android asset-protocol access are not yet compiled or device-tested. Downloaded cover images require network access.
- Catalog artwork and embedded artwork in selected audio are shown in the library and player with centered cover cropping. Catalog artwork redirects to standard Cloudflare R2 hosts. Malformed or unsupported covers fall back to an icon. Android WebView behavior remains unverified.
- User-selected audio files are copied into app-private WebView storage, with persistent favorites, removal, previous/next controls, a session-only local queue, and local playlists. Imported recordings use the WebView audio element. App data removal or uninstall deletes these copies; originals remain untouched.

## Not yet migrated

Persistent account sessions, native device-library scanning, verified background audio and media notification controls, casting, Android equalizer, native background downloads, persistent queue, account-synced playlists, offline recitation, reminders, live compass, desktop appearance options and settings are **not implemented** here. Do not ship this as a replacement until these are ported and tested on real Android hardware. Data and authentication are not shared with the React Native app. `apps/desktop` and `apps/mobile-rn` remain unchanged.

## Windows signed ARM64 release APK

The Tauri migration has its own `build-android-release.bat`; the similarly named script in `apps/mobile-rn` builds the existing React Native app. The Tauri script builds an APK only, signs and verifies it using your own keystore, and stages it as `dist-releases/IslamicLib-Tauri-Android-arm64.apk` without overwriting the existing app's release asset. This is a release-mode build of an incomplete migration, **not a production-ready release**.

1. Install the prerequisites below, Android SDK build tools with `zipalign` supporting `-P 16`, and the ARM64 Rust target. Keep the keystore backed up outside this repository. Never paste passwords into chat or commit them.
2. In a local PowerShell session set `ISLAMICLIB_ANDROID_KEYSTORE` to the absolute path of your own keystore and `ISLAMICLIB_ANDROID_KEY_ALIAS` to its alias. Set `ISLAMICLIB_ANDROID_STORE_PASSWORD` and (if different) `ISLAMICLIB_ANDROID_KEY_PASSWORD` locally. Use an appropriate secure way to supply the values in your environment; the batch script does not print or save them. Do not use the existing app's release key without reviewing the separate application ID and release plan.
3. Run `apps\mobile\build-android-release.bat` from the repository root. It checks dependencies, runs the frontend build and tests, generates the project if needed, applies the icon, builds an ARM64 release APK, aligns it, signs it with the supplied key, and verifies it before staging. Gradle-signed release APKs are intentionally rejected by this script to avoid accidentally publishing with a different key.
4. The output goes to `dist-releases\IslamicLib-Tauri-Android-arm64.apk`. Inspect the printed certificate fingerprint before installation. A previously staged file is left untouched if a build fails; do not mistake it for a fresh build.

The batch script has not been run in this environment (Windows, Java, Rust and the Android SDK are unavailable). It must be validated on the build machine. Its output will not update the existing React Native app because the application IDs differ.

## Setup and build

1. Install Node.js, Rust via rustup, Android Studio, its JDK, Android SDK, platform tools, build tools, command-line tools and NDK. Configure `JAVA_HOME`, `ANDROID_HOME` and `NDK_HOME` as described in [Tauri's prerequisites](https://v2.tauri.app/start/prerequisites/).
2. Install an Android Rust target, for example `rustup target add aarch64-linux-android`. For emulator targets see the Tauri prerequisites.
3. From a checkout of this repository:

   ```bash
   cd apps/mobile
   npm ci
   npm run build
   npm run android:init
   npm run android:icons
   ```

   `android:init` generates the ignored `src-tauri/gen/android` project. The Tauri CLI may ask to install additional Rust targets.
4. For an installable test APK, run `npm run android:apk:debug`. Gradle signs this with its debug key. Find it under `src-tauri/gen/android/app/build/outputs/apk/` in a `debug` directory (or use the path printed at the end of the build). Copy it to the phone or install it with `adb install -r "path-to-debug.apk"`. Alternatively, connect a device or start an emulator and run `npm run android:dev`.

   `npm run android:apk:release` builds only an ARM64 release APK. It is **unsigned** unless release signing is configured using [Tauri Android signing instructions](https://v2.tauri.app/distribute/sign/android/); Android cannot install it as-is. Release signing is a separate step. Debug and release builds signed with different keys cannot update one another; uninstalling the existing app removes its data. The new app ID is separate from the React Native app.

   After running `android:init` on an existing checkout, run `npm run android:icons` to apply the existing IslamicLib Android icon assets to the generated Android project. The icon command writes to the ignored generated project, so repeat it if that project is regenerated.
5. Check catalog loading, surah reading, selected-file playback, screen sizes, safe areas and Android lifecycle behavior on the actual device. Browser rendering is not a native Android test.

If this migration is eventually used to update the existing installed app, changing its application ID, signing key, version code and data migration needs a separately reviewed release plan; otherwise Android will install it as a separate app or reject the update.

The desktop source resources are imported from `../desktop`, and the bundled surah index from `../mobile-rn`; keep those directories in the checkout when building.

### Android reminder notifications

The Reminders section has an opt-in for Android notifications. The app requests notification permission and schedules calendar-based daily or weekly reminders using Tauri's notification plugin. Android may delay delivery because of battery and alarm restrictions. Changing or disabling reminders reschedules only the app's reserved reminder notification IDs. Browser previews retain foreground-only reminders. Reminder schedules are device-local and are not yet synchronized with the account or calculated prayer alerts.
