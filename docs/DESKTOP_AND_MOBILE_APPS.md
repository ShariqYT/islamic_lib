# IslamicLib native apps — Windows & Android (online + offline nasheed player)

IslamicLib ships as a website/PWA first. The native apps are thin shells around
that same website, so there is exactly one codebase to maintain and every
website improvement (new nasheeds, player fixes, Qur'an, reminders) reaches
app users immediately — no app-store review cycle for content changes.

| Platform | Shell | Folder | Installer produced |
| --- | --- | --- | --- |
| Android | [Capacitor](https://capacitorjs.com) (WebView) | [`apps/mobile/`](../apps/mobile) | `.apk` (sideload / direct download) and signed `.aab` (Google Play) |
| Windows | [Tauri 2](https://tauri.app) (WebView2) | [`apps/desktop/`](../apps/desktop) | NSIS `.exe` setup + `.msi` |

Both are built by the **Native apps** GitHub Actions workflow
([`.github/workflows/native-apps.yml`](../.github/workflows/native-apps.yml)),
which uploads the installers as workflow artifacts and — on a `v*` tag —
attaches them to a GitHub Release.

## How online & offline playback works in the apps

The shells load the deployed IslamicLib site (address configured at build
time, see below). Nothing about playback is re-implemented natively:

- **Online:** streaming, sign-in, library, playlists, Qur'an, reminders —
  the full website, exactly as in a browser.
- **Offline:** recordings the listener saves with **“Save for offline
  listening”** (only where the uploader allows it) are stored by the website
  in on-device storage — IndexedDB inside the app's WebView profile
  (`lib/player/offline-library.ts`, 100 MB per track / 500 MB total caps).
  The site's service worker (`public/sw.js`) serves the offline shell
  without a connection, so the app opens to **Offline recordings** with no
  network. Saved recordings survive app restarts and updates because the
  WebView profile is persistent app data.
- **Media controls:** the website already wires the Media Session API
  (`app/player/player-shell.tsx`), so Android shows lock-screen/notification
  controls and Windows shows media-overlay + hardware media-key controls
  while a nasheed plays.
- **First launch must be online** (same as installing the PWA): the site,
  its service worker and the sign-in session have to load once. After that,
  offline playback works without a connection. Each shell also bundles a
  small local fallback page explaining this if the very first load fails.

### Security posture

The remote website gets **no native bridge**:

- Android/Capacitor: no plugins are installed beyond the core runtime; the
  site runs as ordinary web content over HTTPS (`cleartext: false`,
  mixed content off).
- Windows/Tauri: the capability file
  ([`apps/desktop/src-tauri/capabilities/default.json`](../apps/desktop/src-tauri/capabilities/default.json))
  applies to the bundled local page only. The remote site is not a listed
  remote origin, so page content cannot invoke Tauri commands. Off-site
  main-frame navigations (other than Google/GitHub sign-in) are handed to
  the system browser instead of navigating inside the app.

## Configuration: your production address

Both shells are placeholder-addressed in the repository
(`https://islamiclib.example`). Before building anything you distribute, set
the real origin:

- **GitHub Actions:** repo **Settings → Secrets and variables → Actions →
  Variables**: `ISLAMICLIB_WEB_URL=https://your-domain` (the workflow falls
  back to the placeholder when unset).
- **Local builds:** export `ISLAMICLIB_WEB_URL=https://your-domain` before
  building (Capacitor reads it during `cap sync`; Tauri bakes it in at
  compile time, with a launch-time override).

Android deep links (`https://your-domain/…` opens in the app) additionally
use `ISLAMICLIB_WEB_HOST` (the workflow derives it from
`ISLAMICLIB_WEB_URL`). For Android to *verify* those links, the deployed
site's `/.well-known/assetlinks.json` must list the app package
(`app.islamiclib.player`) and your signing certificate fingerprint — set
`ANDROID_TWA_PACKAGE_NAME=app.islamiclib.player` and
`ANDROID_TWA_SHA256_FINGERPRINTS=…` on the website deployment (see
[MOBILE_APP.md](./MOBILE_APP.md)); the variable name is historical, the
route serves any Android package.

## Building Android (APK / AAB)

Prerequisites: Node.js 22+, JDK 17, Android SDK platform 35 + build-tools.

```bash
cd apps/mobile
npm install
export ISLAMICLIB_WEB_URL=https://your-domain
npm run build:debug     # debug APK (installable, debug-signed) — quickest test
npm run build:release   # release AAB (needs a signing keystore, below)
```

The debug APK lands at
`android/app/build/outputs/apk/debug/app-debug.apk` — copy it to a phone (or
install with `adb install app-debug.apk`) to test.

### Release signing (Google Play / proper release APK)

`apps/mobile/android/app/build.gradle` reads signing configuration from the
environment — never commit a keystore. Create one once:

```bash
keytool -genkeypair -v -keystore islamiclib.keystore -alias islamiclib \
  -keyalg RSA -keysize 2048 -validity 10000
```

Locally:

```bash
export ANDROID_KEYSTORE_PATH=/absolute/path/islamiclib.keystore
export ANDROID_KEYSTORE_PASSWORD=…
export ANDROID_KEY_ALIAS=islamiclib
export ANDROID_KEY_PASSWORD=…
npm run build:release   # signed AAB in android/app/build/outputs/bundle/release/
```

In GitHub Actions, add secrets `ANDROID_KEYSTORE_BASE64` (base64 of the
`.keystore` file), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD`. With them set, the workflow also builds the signed
release APK + AAB; without them it builds only the installable debug APK.
**Back up the keystore and passwords** — a lost key cannot be replaced for
an existing Play listing. Version code/name come from
`ISLAMICLIB_VERSION_CODE` / `ISLAMICLIB_VERSION_NAME` (CI uses the run
number / tag name).

## Building Windows (.exe / .msi)

Prerequisites: Node.js 22+, Rust (stable, via
[rustup](https://rustup.rs)), and on Windows the WebView2 runtime (preinstalled
on Windows 10/11; the installer can also download its bootstrapper).
Building the Windows installers requires a Windows machine — the GitHub
Actions workflow uses a `windows-latest` runner.

```bash
cd apps/desktop
npm install
export ISLAMICLIB_WEB_URL=https://your-domain   # PowerShell: $env:ISLAMICLIB_WEB_URL="…"
npm run build    # NSIS setup .exe + .msi in src-tauri/target/release/bundle/
npm run dev      # run against your local website dev server
```

Notes:

- The app is not code-signed by default, so Windows SmartScreen shows a
  “more info → Run anyway” prompt on first install. To remove it, sign the
  `.exe`/`.msi` with an Authenticode certificate (e.g. via
  `signtool` in CI after `tauri build`) — optional for direct distribution.
- The same Tauri project also builds macOS/Linux bundles if ever needed;
  only Windows targets are enabled in `tauri.conf.json` today.

## Getting installers without building locally (GitHub Actions)

1. Push to GitHub, then open **Actions → Native apps → Run workflow** (or
   run `gh workflow run native-apps.yml --ref <branch>`). Pull requests that
   touch `apps/` also build both apps automatically.
2. When the run finishes, download artifacts from the run page:
   `islamiclib-android-apk`, `islamiclib-android-aab` (signed builds only),
   `islamiclib-windows-installers`.
3. For a permanent download link, push a version tag — the workflow then
   also creates a GitHub Release with the installers attached:

   ```bash
   git tag v0.1.0 && git push origin v0.1.0
   ```

4. Point the website at those assets so visitors get download buttons on
   [`/app`](../app/[lang]/app/page.tsx):

   ```
   NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL=https://github.com/<owner>/<repo>/releases/download/v0.1.0/IslamicLib_0.1.0_x64-setup.exe
   NEXT_PUBLIC_ANDROID_APK_URL=https://github.com/<owner>/<repo>/releases/download/v0.1.0/app-release.apk
   ```

   (Exact asset file names are shown on the Release page / in the workflow
   artifacts.) The buttons only appear when these variables are set.

## Updating the apps

- **Website changes:** automatic — the shells load the live site.
- **Shell changes** (icons, window behaviour, permissions): rebuild and
  redistribute. Android users update by installing the newer APK over the
  old one (same signing key, higher `ISLAMICLIB_VERSION_CODE`); Windows
  users run the newer setup over the old install. The Windows shell is
  single-instance: launching it again focuses the existing window.

## Limitations & honest caveats

- **First launch needs internet**, for the site, service worker and sign-in
  (see above). Offline *saved recordings* then work indefinitely offline.
- **Offline storage is browser-profile storage** (IndexedDB): generous, but
  the OS can evict WebView data under severe storage pressure, and it is
  capped by the website at 500 MB total. “Download” (where the uploader
  allows it) remains the way to keep a file copy outside the app.
- **Background playback** follows the platform WebView: media-session
  controls work, but if Android kills the WebView process under memory
  pressure, playback stops (same as a browser tab). A future upgrade path,
  if needed, is a native media service — deliberately out of scope for this
  shell so the website stays the single source of truth.
- **iOS** is intentionally not included: Apple requires a Mac + Xcode and
  restricts browser-wrapper apps; the installable PWA (`/app`) covers iOS
  for now. See [MOBILE_APP.md](./MOBILE_APP.md).

## Project layout

```text
apps/
  mobile/                  Capacitor Android app
    capacitor.config.ts    app id, site URL (ISLAMICLIB_WEB_URL), navigation policy
    www/index.html         bundled fallback page (first-launch offline)
    android/               generated Gradle project (icons, manifest, signing hooks)
    resources/android/     source launcher icons the android/ copies came from
  desktop/                 Tauri Windows app
    ui/index.html          bundled local page (frontendDist)
    src-tauri/
      tauri.conf.json      window/bundle config (NSIS + MSI, icons)
      src/lib.rs           loads the site, navigation policy, single-instance
      capabilities/        IPC permissions (local page only — none for the site)
      icons/               .ico/.icns/.png generated from public/brand/icon-512.png
.github/workflows/native-apps.yml   builds both, publishes Release on v* tags
```
