# IslamicLib Android — Tauri 2

This is the Tauri 2 + Rust Android app. Its Android-specific interface and native playback bridge live in this directory; desktop and `apps/mobile-rn` are separate apps. The application ID is `app.islamiclib.mobile`, so Android installs it alongside the React Native app (`app.islamiclib.player`). It does not migrate app data or replace the published app.

## What is implemented

- Android-oriented React/Vite interface, adaptive layout, touch-sized player controls, five destination bottom navigation, safe-area handling and reduced-motion support. Tauri renders the interface in Android WebView; it is not a native-widget UI. Real-device and accessibility verification is still needed.
- Public catalog search and account features, including account favorites, playlists, profile settings, notifications and playback-state sync, are connected to the website API. Android stores sign-in credentials encrypted with the Keystore and retries session restoration when online. Streaming is restricted to approved IslamicLib media hosts.
- Bundled surah index; reader reuses the desktop Qur'an service, translations, verse recitation, tafsir and reading plans. Bookmarks and plan progress are stored locally. Chapters are fetched on demand. Verse recitation needs a network connection; full-surah recitations can be downloaded for offline playback.
- Prayer calculations, Qibla bearing, Hijri dates, prayer guides and supplications use the desktop resources directly. The bearing is not a live compass. Prayer calculations are estimates; check local times.
- The Android Media3 `MediaSessionService` owns one queue for device recordings, catalog streams, Qur’an verses and recitations, and downloaded audio. It handles background advancement, repeat, shuffle, crossfade, position and queue restoration after the app activity or process is recreated. Queue snapshots remain device-local. SAF folder grants are retained for rescans; recordings are copied into app-private storage before playback. WebView-imported audio remains in-app-only if native playback cannot start.
- Android checks for a Tauri-specific GitHub release at startup and shows an update banner; Settings can recheck, display release notes and download the APK. It requires GitHub SHA-256 and size metadata, verifies the bytes, then opens Android’s package installer for confirmation. The APK needs the same signing key as the installed app. The updater ignores `IslamicLib-Android-*.apk`, which belongs to the separate React Native app. Play Store installations should update through Google Play.
- The player includes the desktop five-band EQ presets, adjustable gains, playback speed, repeat and shuffle; native Media3 EQ covers streams and downloads, while Web Audio filters cover imported recordings. EQ is unavailable during Cast playback.
- The player includes the desktop visualizer styles with configurable quality and frame rate. It is intentionally decorative and does not request microphone access. Auto mode uses WebView animation-frame pacing; Android device refresh-rate behavior needs on-device profiling.
- The player uses embedded or catalog artwork for a blurred, artwork-tinted background. It also offers Google Cast for network audio and Android's system output picker for native Media3 playback. Phone-private recordings are not offered to Cast because remote receivers cannot read their app-private files.
- Permitted catalog downloads are saved to app-private storage for offline playback and removal; download permission is checked by the server. Downloaded cover images require network access.
- Android includes the guided getting-started tour, a hardware-keyboard shortcut guide and shortcuts, an immersive Zen player, and Android picture-in-picture for the expanded player. The system media notification and lock screen provide the tray-style background controls available on Android; a desktop system tray is not part of Android.
- The Settings page carries the desktop atmosphere themes, light/dark/system modes, accents, surface materials, power-saving profile, player preferences, account shortcut, language direction and prayer-time alerts. The menu also exposes shortcuts to albums, reciters, favorites, history, queue, insights, folders and downloads. Urdu and Arabic translate navigation and common controls across the reader, library, player, account, insights and settings; a few long or server-supplied texts remain in their source language.
- Listening insights include listening time, plays, average session length, library completion, favorites, listening by reciter and album, top recordings and recent listening. Session boundaries use a 30-minute idle gap and the data is stored locally.
- Catalog artwork and embedded artwork in selected audio are shown in the library and player with centered cover cropping. Catalog artwork redirects to standard Cloudflare R2 hosts. Malformed or unsupported covers fall back to an icon. Android WebView behavior remains unverified.
- Audio selected from the WebView file input is copied into app-private IndexedDB. Android SAF imports and folders are scanned natively and copied into app-private recordings. The account notification inbox opens validated IslamicLib action links and supports read actions. Both audio paths have favorites, removal, playlists, recent history and listening insights. App data removal or uninstall deletes app copies; originals remain untouched.

## Not yet migrated

Remaining platform work includes real-device validation. A desktop system tray has no direct Android equivalent, so Android uses its media notification, lock screen and picture-in-picture. Prayer alerts run only while the app is visible; user-created reminders can use Android notifications. The frontend build and Rust host check pass. An Android APK build could not run in this workspace because the Android SDK is unavailable. Cast discovery, Media3 effects, background notification artwork, lifecycle behavior and accessibility still need a physical-device check. Urdu and Arabic cover the main mobile interface, though a few long or server-supplied texts remain untranslated. OS and vendor behavior can vary. Data and authentication are not shared with the React Native app. `apps/desktop` and `apps/mobile-rn` remain unchanged.

## Windows signed ARM64 release APK

The Tauri migration has its own `build-android-release.bat`; the similarly named script in `apps/mobile-rn` builds the existing React Native app. The Tauri script builds an APK only, signs and verifies it using your own keystore, and stages `IslamicLib-Tauri-Android-v<version>-arm64.apk` and `IslamicLib-Tauri-Android-latest.apk` under `dist-releases`. Upload both assets to the matching GitHub release tag for the in-app updater. Their Tauri-specific names and separate application ID prevent an update from installing the React Native app. This is a release-mode build of an incomplete migration, **not a production-ready release**.

1. Install the prerequisites below, Android SDK build tools with `zipalign` supporting `-P 16`, and the ARM64 Rust target. Keep the keystore backed up outside this repository. Never paste passwords into chat or commit them.
2. In a local PowerShell session set `ISLAMICLIB_ANDROID_KEYSTORE` to the absolute path of your own keystore and `ISLAMICLIB_ANDROID_KEY_ALIAS` to its alias. Set `ISLAMICLIB_ANDROID_STORE_PASSWORD` and (if different) `ISLAMICLIB_ANDROID_KEY_PASSWORD` locally. Use an appropriate secure way to supply the values in your environment; the batch script does not print or save them. Do not use the existing app's release key without reviewing the separate application ID and release plan.
To check your keystore path before building, run `Test-Path -LiteralPath $env:ISLAMICLIB_ANDROID_KEYSTORE -PathType Leaf` in PowerShell. It must return `True`: the value must be the full **file** path, not just a folder, and must not include literal quotation marks. If needed, enter it locally with `$env:ISLAMICLIB_ANDROID_KEYSTORE = (Read-Host "Full keystore file path").Trim('"')`. Do not paste passwords into chat. A different key cannot update an APK signed by the original key.

3. Run `apps\mobile\build-android-release.bat` from the repository root. It checks dependencies, runs the frontend build and tests, generates the project if needed, applies the icon, builds an ARM64 release APK, aligns it, signs it with the supplied key, and verifies it before staging. Gradle-signed release APKs are intentionally rejected by this script to avoid accidentally publishing with a different key.
4. The outputs go to `dist-releases\IslamicLib-Tauri-Android-v<version>-arm64.apk` and `dist-releases\IslamicLib-Tauri-Android-latest.apk`. Upload both to the GitHub release whose tag matches the version. Inspect the printed certificate fingerprint before installation. A previously staged file is left untouched if a build fails; do not mistake it for a fresh build.

The signed release batch script has not been run here. This workspace currently has no Android SDK, so the APK build and device behavior need validation on the Android build machine. The signed release script must be validated there. Its output will not update the existing React Native app because the application IDs differ.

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

Shared desktop source resources are imported from `../desktop`; keep the desktop directory in the checkout when building. The icon, Qur’an font and surah index are bundled within `apps/mobile`.

### Android reminder notifications

The Reminders section has an opt-in for Android notifications. The app requests notification permission and schedules calendar-based daily or weekly reminders using Tauri's notification plugin. Android may delay delivery because of battery and alarm restrictions. Changing or disabling reminders reschedules only the app's reserved reminder notification IDs. Browser previews retain foreground-only reminders. Reminder schedules are device-local and are not yet synchronized with the account or calculated prayer alerts.
