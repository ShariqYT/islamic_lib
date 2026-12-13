# IslamicLib Android — Tauri 2

This is a **work-in-progress migration**, separate from `apps/mobile-rn` and the Windows app. It is not a feature-complete replacement. The Android application ID is currently `app.islamiclib.mobile` so it can be installed alongside the existing React Native app (`app.islamiclib.player`); it does not migrate existing app data or replace the published app.

## What is implemented

- Android-oriented React/Vite interface, adaptive layout and reduced-motion support.
- Public catalog search through a narrow read-only Rust command.
- Bundled surah index; reader reuses the desktop Qur'an service and fetches chapters on demand.
- Prayer calculations and supplications use the desktop resources directly. Prayer calculations are estimates; check local times.
- User-selected audio files are copied into app-private WebView storage, with persistent favorites, removal and previous/next controls. Playback uses the WebView audio element and requires Android WebView/device verification. App data removal or uninstall deletes these copies; originals remain untouched.

## Not yet migrated

Account login, authenticated catalog streaming, native device-library scanning and embedded artwork, background audio and media notification controls, casting, Android equalizer, downloads, queue, playlists, recitation, reminders, compass, desktop appearance options and settings are **not implemented** here. Do not ship this as a replacement until these are ported and tested on real Android hardware. Data and authentication are not shared with the React Native app. `apps/desktop` and `apps/mobile-rn` remain unchanged.

## Setup and build

1. Install Node.js, Rust via rustup, Android Studio, its JDK, Android SDK, platform tools, build tools, command-line tools and NDK. Configure `JAVA_HOME`, `ANDROID_HOME` and `NDK_HOME` as described in [Tauri's prerequisites](https://v2.tauri.app/start/prerequisites/).
2. Install an Android Rust target, for example `rustup target add aarch64-linux-android`. For emulator targets see the Tauri prerequisites.
3. From a checkout of this repository:

   ```bash
   cd apps/mobile
   npm ci
   npm run build
   npm run android:init
   ```

   `android:init` generates the ignored `src-tauri/gen/android` project. The Tauri CLI may ask to install additional Rust targets.
4. Connect a device or start an emulator and run `npm run android:dev`. To produce a release build, run `npm run android:build`; configure signing separately for distribution.
5. Check catalog loading, surah reading, selected-file playback, screen sizes, safe areas and Android lifecycle behavior on the actual device. Browser rendering is not a native Android test.

If this migration is eventually used to update the existing installed app, changing its application ID, signing key, version code and data migration needs a separately reviewed release plan; otherwise Android will install it as a separate app or reject the update.

The desktop source resources are imported from `../desktop`, and the bundled surah index from `../mobile-rn`; keep those directories in the checkout when building.
