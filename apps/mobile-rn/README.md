# IslamicLib Player (React Native)

The native Android app for [IslamicLib](https://islamiclib.vercel.app) — local
nasheed library playback, Qur'an, worship tools, and the streaming catalog,
all behind one emerald-and-gold design system.

This is a full reimplementation of the previous Kotlin/XML app
(`apps/mobile`, kept in the repo as a frozen reference until parity is
verified) using Expo (managed workflow) + React Native.

## Stack

- Expo SDK 58, React Native 0.88, React 19, TypeScript (strict)
- Custom 5-tab Android navigation — compact destination bar with a mini player
  dock and tablet-safe centered page width
- `expo-audio` — background playback (foreground service, media controls)
- `react-native-reanimated` — UI-thread visualizer frames follow the active
  display refresh cadence in balanced mode; power saver throttles animation
- `react-native-google-cast` — Android Cast device discovery and remote playback
- `expo-media-library` (legacy API) — on-device audio scan
- `expo-file-system` (legacy API) — Qur'an text disk cache (works offline after first read)
- `@react-native-async-storage/async-storage` — session cookie jar, favorites,
  sort mode, listening stats
- Android artwork palettes — blurred player backgrounds follow local or catalog
  cover art, with seeded gradients as the no-art fallback

## npm standalone (not in the pnpm workspace)

The repo root is a pnpm workspace without a `packages:` list, and Expo's
tooling expects npm-style installs. This app is deliberately **not** registered
in `pnpm-workspace.yaml`: install and run everything from inside
`apps/mobile-rn/` with npm. Its `node_modules` is ignored by git.

## Develop

```bash
cd apps/mobile-rn
npm install
npx expo start            # dev server + QR code
npx expo start --android  # open on a connected Android device / MuMu emulator
```

Static checks (what CI can run without an Android SDK):

```bash
npx tsc --noEmit          # strict typecheck — must stay clean
npx expo export --platform android   # full Metro bundle; catches import/resolution errors
```

### Building the APK (Windows)

One-click from `apps/mobile-rn/`:

```powershell
.\build-android.bat
```

it stops stale Gradle daemons (a daemon without node on PATH fails with
`Cannot convert '' to File` during `:app` evaluation), checks Node and the
Android SDK, writes `android/local.properties`, disables Gradle's VFS file
watcher (`org.gradle.vfs.watch=false` — the native watcher dies with
`std::bad_alloc` on large trees) with a 4 GB daemon heap, limits the build to
the x86_64 ABI MuMu uses, rebuilds, and prints the debug-APK path. Install on MuMu with
`adb connect 127.0.0.1:7555 && adb install -r android\app\build\outputs\apk\debug\app-debug.apk`.

Manual equivalent: `npx expo prebuild --platform android --no-install`, then
`cd android && .\gradlew.bat assembleDebug`.

Cloud build instead: `npx eas-cli@latest build -p android --profile preview`
(free Expo account; emits an APK).

## What's implemented

- Library tab: device audio scan (Android 13+ granular `audio` permission),
  file and folder import, search, sort, multi-select, offline downloads,
  artist and album groupings, synced favorites, playlists and listening history
- Browse: full catalog, trending, new releases, public playlists, server-side
  filters (language, recording type, performance, mood and lyrics), streaming,
  account favorites, offline saves and add-to-playlist
- Player: background playback, lock-screen/media controls, queue and lyrics,
  shuffle/repeat, speed, sleep timer, native 5-band EQ for local and catalog
  playback, six refresh-synced decorative visualizer modes, sound modes, queue
  snapshots, hearing protection, Car Mode, Google Cast and device audio settings
- Qur'an: 114 surahs, Arabic, transliteration, ten translations, bookmarks and
  recitation playback with five reciters
- Worship: prayer-time estimates and Qibla compass, Hijri dates, dhikr counter,
  du'as, Hisn al-Muslim, prayer guides and recurring device reminders while the
  app is open
- Account: sign-in, profile, security, email preferences, notifications and
  account deletion through the shared IslamicLib session

## Platform-specific differences

- Android does not yet schedule local prayer or dhikr notifications while the
  app is closed. Worship guidance and prayer times are available in the app.
- Device recordings are shown as a searchable library; desktop-only folder
  indexing and folder management use Android's system media-library model
  instead of the desktop folder tree.
- Google Cast streams online catalog items. Phone-local files remain on the
  device; Bluetooth and speaker routing use Android's system audio controls.
- The visualizer intentionally remains decorative and requests no microphone
  permission. Android frame callbacks follow the display cadence while the
  app is active; power-saver mode reduces the drawing rate.

## Notes

- Cookies never leave AsyncStorage (`fl.cookies`); the app talks only to
  `https://islamiclib.vercel.app` and the Qur'an/audio CDNs above.
- Hisn al-Muslim entries stream through `islamiclib.vercel.app/api/worship/hisn/:id`
  (server-side allowlisted upstream). Hisn audio URLs are restricted to
  `www.hisnmuslim.com` when played.
- Local debug APK builds are written to `android/app/build/outputs/apk/debug/app-debug.apk`.
- Runtime interaction should be checked on an Android device or emulator.
