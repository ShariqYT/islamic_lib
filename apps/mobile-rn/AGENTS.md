# IslamicLib Player — agent notes

Expo (managed) + React Native + TypeScript. React Navigation
(`@react-navigation/bottom-tabs`), **not** Expo Router — routes live in
`App.tsx`. See `README.md` for the full picture.

## Workflow rules for this app

1. Install packages with `npm install` inside `apps/mobile-rn/` only — this
   app is npm-standalone and deliberately **not** in the pnpm workspace.
2. Expo ships breaking changes every SDK. The installed SDK is 58
   (`expo` in `package.json`). For any Expo/EAS/RN API, check the versioned
   docs (`https://docs.expo.dev/versions/v58.0.0/`) and the type definitions
   in `node_modules` before trusting memory.
   - SDK 58 moved `expo-file-system` and `expo-media-library` APIs: the
     classic API is imported from `expo-file-system/legacy` and
     `expo-media-library/legacy`. The root import has different semantics.
3. `npx tsc --noEmit` must stay clean. `npx expo export --platform android`
   is the closest thing to a build without an Android SDK — run it after
   touching imports/config.
4. This app cannot be run headlessly in the repo sandbox (no Android SDK).
   Runtime verification happens on the developer's machine / MuMu emulator;
   do not claim on-device behavior from static checks alone.
5. Never edit `ios/` or `android/` if generated (CNG) — configure via
   `app.json` + config plugins.
6. The Kotlin app in `apps/mobile` is a frozen reference. Do not modify it
   from RN work; delete it only when the RN app reaches verified parity.
