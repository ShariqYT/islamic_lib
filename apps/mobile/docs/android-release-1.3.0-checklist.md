# Android 1.3.0 release readiness

This is a release checklist, not a device certification. The Tauri Android app has a separate application ID from the React Native app. Do not promise automatic data migration or an in-place update between them.

## Required before release

- [ ] Deploy the website version containing `/api/catalog/detail/[kind]/[slug]` and verify catalog detail, artist, album, lyrics, playlists, artwork and downloads against production. A mobile APK alone cannot deploy the API. Confirm production's actual deployment, not just the repository branch.
- [ ] Build the ARM64 signed APK on Windows using `apps\mobile\build-android-release.bat`. Verify the printed signing fingerprint matches the installed Tauri release and preserve the signing key and passwords outside the repository. Confirm the staged APK is newly built and install it over the preceding Tauri release without losing data.
- [ ] Test local imported audio, downloaded audio, catalog streaming and Qur'an audio: play, pause, seek, queue changes while paused and playing, next/previous, repeat, background/lock screen, app restart, headphone and Bluetooth controls, audio focus and intermittent connectivity. Test multiple file formats and long listening sessions.
- [ ] Verify Cast discovery, connection, pause/resume and disconnection with a real receiver. Confirm the receiver can access each advertised source; local/private sources are not necessarily Cast-compatible. Check lyric following and right-to-left fill on device.
- [ ] Test sign-in/out, account state, download and deletion, feedback, permissions, location accuracy, compass, notifications/reminders, picture-in-picture, output selection and update installation on supported Android versions. Confirm prayer times against a trusted local timetable and chosen calculation method; prayer alerts are currently foreground-only.
- [ ] Inspect small and large phones, landscape, display cutouts, gesture navigation, large system font sizes, RTL languages, long text, accessibility labels, focus, reduced motion and every major page/dialog. Check for clipping, unreachable controls and unintended horizontal scrolling.
- [ ] Profile memory, battery, startup, library scans, large queues, catalog navigation and background playback on representative lower-end hardware. Check behavior with no network and limited storage.
- [ ] Confirm privacy disclosures, permissions and release store metadata accurately describe the product and its limitations. Native visualization asks for audio recording permission for playback analysis.
- [ ] Confirm remaining known scope gaps are acceptable, including Android audio “Open with”, incomplete desktop parity, foreground-only prayer alerts, offline artwork and native behavior listed in `desktop-parity-audit.md`.

## Automated checks and limitations

Run `npm ci`, `npm run build` and `npx vitest run` from `apps/mobile`. The release script runs these checks before the Android build. Public catalog data is cached with bounded memory/disk sizes, in-flight request deduplication and stale-on-error fallback; search queries are not persisted. Cache results can be stale when offline. Explicit refresh requests current data, falling back to saved data if unavailable. Never cache authentication, media URLs or account responses in the public catalog cache.

Automated frontend tests and source checks do not establish Android compilation, visual layout, native security, playback, Cast, background operation or signing correctness. This workspace lacks the Android SDK, emulator/device and browser rendering tools. Record device models, Android versions, build and test results before calling this release production-ready.
