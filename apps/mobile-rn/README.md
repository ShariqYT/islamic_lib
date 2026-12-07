# IslamicLib Player (React Native)

The native Android app for [IslamicLib](https://islamiclib.vercel.app) — local
nasheed library playback, Qur'an, worship tools, and the streaming catalog,
all behind one emerald-and-gold design system.

This is a full reimplementation of the previous Kotlin/XML app
(`apps/mobile`, kept in the repo as a frozen reference until parity is
verified) using Expo (managed workflow) + React Native.

## Stack

- Expo SDK 58, React Native 0.88, React 19, TypeScript (strict)
- `@react-navigation/bottom-tabs` — flush 5-tab bottom bar with a gold hairline
  and a slim floating mini player above it
- `expo-audio` — background playback (foreground service, media controls)
- `expo-media-library` (legacy API) — on-device audio scan
- `expo-file-system` (legacy API) — Qur'an text disk cache (works offline after first read)
- `@react-native-async-storage/async-storage` — session cookie jar, favorites,
  sort mode, listening stats
- Deterministic generated artwork (seeded gradient tiles) — no network art required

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

- Player tab: device audio scan (Android 13+ granular `audio` permission),
  search, sort (title/artist/length), favorites filter, flat rows
- Now Playing: immersive stage, hairline seek, shuffle / repeat off-all-one
- Mini player on every tab + Insights (listening-time stats, device-local)
- Online tab: trending + full-text catalog search, streaming (sign-in
  required), cross-device favorites (account-backed, optimistic UI)
- Qur'an tab: 114 surahs, Arabic + transliteration + 10 translations,
  verse-by-verse recitation playback (5 reciters)
- Worship tab: bundled du'as (40), Hisn al-Muslim (132 chapters via the
  website's allowlisted proxy), dhikr counter, prayer guides
- Account tab: sign-in (NextAuth credentials flow, cookie jar), weekly
  digest toggle, change password, sign-out

## Not yet (deliberately deferred)

- EQ / visualizer / sleep timer — port after core verification on-device
- Downloads / offline listening for the online catalog
- Push notifications, reminders (LocalReminders port)
- Desktop/website theme parity beyond the shared emerald system

## Notes

- Cookies never leave AsyncStorage (`fl.cookies`); the app talks only to
  `https://islamiclib.vercel.app` and the Qur'an/audio CDNs above.
- Hisn al-Muslim entries stream through `islamiclib.vercel.app/api/worship/hisn/:id`
  (server-side allowlisted upstream). Hisn audio URLs are restricted to
  `www.hisnmuslim.com` when played.
- The app can't be run from this repo's CI/sandbox (no Android SDK); build
  and runtime verification happens on a developer machine / MuMu emulator.
