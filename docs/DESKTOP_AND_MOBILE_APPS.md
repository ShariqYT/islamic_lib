# IslamicLib native apps — Windows & Android (online + offline nasheed player)

IslamicLib ships as a website/PWA first. The native apps are thin shells around
that same website, so there is exactly one codebase to maintain and every
website improvement (new nasheeds, player fixes, Qur'an, reminders) reaches
app users immediately — no app-store review cycle for content changes.

| Platform | Shell | Folder | Installer produced |
| --- | --- | --- | --- |
| Android | [Capacitor](https://capacitorjs.com) (WebView) | [`apps/mobile/`](../apps/mobile) | `.apk` (sideload / direct download) and signed `.aab` (Google Play) |
| Windows | [Electron](https://www.electronjs.org) (Chromium) | [`apps/desktop/`](../apps/desktop) | NSIS `.exe` setup (and a portable `.exe` on request) |

> **Building the binaries:** the shells are complete in this repository, but
> installers must be *compiled* somewhere with the platform toolchains
> (Android SDK for the APK; a normal internet connection for Electron's
> downloads). The GitHub Actions workflow below does this automatically
> **when Actions minutes are available** — if your quota is exhausted, use
> the one-click local builds (`build-windows.bat` / `build-apk.bat`), which
> need only Node.js (Windows) or Node.js + Android Studio (Android) on your
> own PC. For Android there is also a no-build route via PWABuilder (below).

## How online & offline playback works in the apps

The shells load the deployed IslamicLib site (address configured at build
time, see below). Nothing about playback is re-implemented natively:

- **Online:** streaming, sign-in, library, playlists, Qur'an, reminders —
  the full website, exactly as in a browser.
- **Offline:** recordings the listener saves with **“Save for offline
  listening”** (only where the uploader allows it) are stored by the website
  in on-device storage — IndexedDB inside the app's WebView/Chromium profile
  (`lib/player/offline-library.ts`, 100 MB per track / 500 MB total caps).
  The site's service worker (`public/sw.js`) serves the offline shell
  without a connection, so the app opens to **Offline recordings** with no
  network. Saved recordings survive app restarts and updates because the
  app profile is persistent app data.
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
- Windows/Electron: the window runs with `nodeIntegration: false`,
  `contextIsolation: true` and the Chromium sandbox enabled, so page
  content cannot reach Node or Electron APIs. Off-site main-frame
  navigations (other than Google/GitHub sign-in) are handed to the system
  browser instead of navigating inside the app.

## Configuration: your production address

Both shells are placeholder-addressed in the repository
(`https://islamiclib.example`). Before building anything you distribute, set
the real origin:

- **Local builds:** `set ISLAMICLIB_WEB_URL=https://your-domain` (Windows)
  or `export ISLAMICLIB_WEB_URL=https://your-domain` (macOS/Linux) before
  building. The one-click scripts below say this too.
- **GitHub Actions:** repo **Settings → Secrets and variables → Actions →
  Variables**: `ISLAMICLIB_WEB_URL=https://your-domain` (the workflow falls
  back to the placeholder when unset).

Android deep links (`https://your-domain/…` opens in the app) additionally
use `ISLAMICLIB_WEB_HOST` (the workflow derives it from
`ISLAMICLIB_WEB_URL`; the local scripts derive it during `cap sync` via the
same environment variable if you set it — otherwise deep links point at the
placeholder host and simply stay inert). For Android to *verify* those
links, the deployed site's `/.well-known/assetlinks.json` must list the app
package (`app.islamiclib.player`) and your signing certificate fingerprint —
set `ANDROID_TWA_PACKAGE_NAME=app.islamiclib.player` and
`ANDROID_TWA_SHA256_FINGERPRINTS=…` on the website deployment (see
[MOBILE_APP.md](./MOBILE_APP.md)); the variable name is historical, the
route serves any Android package.

## Building Android (APK / AAB)

### Easiest: one-click script (Windows)

Install [Node.js 22 LTS](https://nodejs.org) and
[Android Studio](https://developer.android.com/studio) (free; includes the
JDK and Android SDK — in Android Studio's SDK Manager, install
**Android 15 / API 35**), then double-click:

```text
apps\mobile\build-apk.bat
```

It finds the SDK/JDK, installs npm dependencies, syncs Capacitor with
`ISLAMICLIB_WEB_URL`, builds, and leaves **`IslamicLib-debug.apk`** in
`apps/mobile/` ready to copy to a phone. On macOS/Linux use
`apps/mobile/build-apk.sh` instead (needs JDK 17 + the SDK installed).

### No-build alternative: PWABuilder (APK from your live site)

If your website is already deployed on HTTPS, you can generate an Android
app without installing anything locally:

1. Go to [pwabuilder.com](https://www.pwabuilder.com) and enter your site URL.
2. Choose **Package for stores → Android**, sign in with a Microsoft account
   if prompted, and download the generated APK/AAB.
3. That package is a Trusted Web Activity (TWA) wrapping the same site —
   see [MOBILE_APP.md](./MOBILE_APP.md) for the `assetlinks.json` setup that
   removes the browser address bar.

### Manual build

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

## Building Windows (.exe)

### Easiest: one-click script

Install [Node.js 22 LTS](https://nodejs.org) — that's the only prerequisite
(no Rust, no Visual Studio) — then double-click:

```text
apps\desktop\build-windows.bat
```

It installs dependencies, bakes in `ISLAMICLIB_WEB_URL`, builds, and opens
the `release` folder containing **`IslamicLib-0.1.0-setup.exe`**.

### Manual build

```bat
cd apps\desktop
set ISLAMICLIB_WEB_URL=https://your-domain
npm install
npm run build:win        :: NSIS setup .exe in release\
npm run build:portable   :: single-file portable .exe (no install) in release\
npm start                :: run the shell against the live site for a quick test
```

Notes:

- Electron downloads its Chromium runtime from GitHub during the build, so
  the first build needs internet and takes a few minutes (~80 MB installer
  result — Electron bundles a full Chromium).
- The app is not code-signed by default, so Windows SmartScreen shows a
  “more info → Run anyway” prompt on first install. To remove it, sign the
  `.exe` with an Authenticode certificate — optional for direct distribution.
- The same Electron project also builds macOS/Linux apps (`npm run pack:dir`
  etc.); only the Windows installer is wired up here.

## GitHub Actions (optional — needs minutes)

The **Native apps** workflow
([`.github/workflows/native-apps.yml`](../.github/workflows/native-apps.yml))
builds both apps on GitHub runners, uploads the installers as workflow
artifacts, and — on a `v*` tag — attaches them to a GitHub Release. It is a
convenience for when Actions minutes are available; the local builds above
produce identical installers. If your Actions usage is at 100%, the local
scripts are the way — they use no Actions minutes at all.

After building locally, you can publish the files yourself: create a release
at **GitHub → Releases → Draft a new release** (tag `v0.1.0`) and attach
`IslamicLib-0.1.0-setup.exe` and/or `IslamicLib-debug.apk`, then point the
website at them:

```
NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL=https://github.com/<owner>/<repo>/releases/download/v0.1.0/IslamicLib-0.1.0-setup.exe
NEXT_PUBLIC_ANDROID_APK_URL=https://github.com/<owner>/<repo>/releases/download/v0.1.0/IslamicLib-debug.apk
```

The buttons only appear on [`/app`](../app/[lang]/app/page.tsx) when these
variables are set (exact asset names are on the Release page).

## Updating the apps

- **Website changes:** automatic — the shells load the live site.
- **Shell changes** (icons, window behaviour, permissions): rebuild and
  redistribute. Android users update by installing the newer APK over the
  old one (same signing key, higher `ISLAMICLIB_VERSION_CODE`); Windows
  users run the newer setup over the old install. Both shells are
  single-instance: launching again focuses the existing window.

## Limitations & honest caveats

- **First launch needs internet**, for the site, service worker and sign-in
  (see above). Offline *saved recordings* then work indefinitely offline.
- **Offline storage is browser-profile storage** (IndexedDB): generous, but
  the OS can evict app data under severe storage pressure, and it is
  capped by the website at 500 MB total. “Download” (where the uploader
  allows it) remains the way to keep a file copy outside the app.
- **Background playback** follows the platform WebView/Chromium:
  media-session controls work, but if Android kills the process under
  memory pressure, playback stops (same as a browser tab). A future upgrade
  path, if needed, is a native media service — deliberately out of scope
  for this shell so the website stays the single source of truth.
- **iOS** is intentionally not included: Apple requires a Mac + Xcode and
  restricts browser-wrapper apps; the installable PWA (`/app`) covers iOS
  for now. See [MOBILE_APP.md](./MOBILE_APP.md).

## Project layout

```text
apps/
  mobile/                  Capacitor Android app
    build-apk.bat          one-click APK build (Windows)
    build-apk.sh           one-click APK build (macOS/Linux)
    capacitor.config.ts    app id, site URL (ISLAMICLIB_WEB_URL), navigation policy
    www/index.html         bundled fallback page (first-launch offline)
    android/               generated Gradle project (icons, manifest, signing hooks)
    resources/android/     source launcher icons the android/ copies came from
  desktop/                 Electron Windows app
    build-windows.bat      one-click installer build (Windows)
    main.cjs               window, navigation policy, single-instance
    config.json            site URL baked in at build time (scripts/write-config.cjs)
    build/icon.ico|png     installer/app icons (from public/brand/icon-512.png)
.github/workflows/native-apps.yml   optional CI build (needs Actions minutes)
```
