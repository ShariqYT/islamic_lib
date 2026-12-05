# IslamicLib native apps — Windows & Android (online + offline nasheed player)

IslamicLib ships as a website/PWA first. The native apps are thin shells around
that same website, so there is exactly one codebase to maintain and every
website improvement (new nasheeds, player fixes, Qur'an, reminders) reaches
app users immediately — no app-store review cycle for content changes.

| Platform | Shell | Folder | Installer produced |
| --- | --- | --- | --- |
| Android | Native Kotlin + Media3 (ExoPlayer) | [`apps/mobile/`](../apps/mobile) | Offline player `.apk` (sideload / direct download) and signed `.aab` (Google Play) |
| Windows | [Tauri 2](https://tauri.app) (WebView2) | [`apps/desktop/`](../apps/desktop) | Offline nasheed player — NSIS `.exe` + `.msi` (a few MB); Online Library WebView is created only when opened |

> **Building the binaries:** the shells are complete in this repository, but
> installers must be *compiled* somewhere with the platform toolchains
> (Android SDK for the APK; Rust for the
> Windows installer). The GitHub Actions workflow below does this automatically
> **when Actions minutes are available** — if your quota is exhausted, use
> the one-click local builds (`build-windows.bat` / `build-apk.bat`), which
> need only Node.js + Rust (Windows) or Node.js + Android Studio (Android) on
> your own PC. For Android there is also a no-build route via PWABuilder (below).

## How online & offline playback works in the apps

The shells load the deployed IslamicLib site (address configured at build
time, see below). Nothing about playback is re-implemented natively:

- **Online:** streaming, sign-in, library, playlists, Qur'an, reminders —
  the full website, exactly as in a browser.
- **Offline:** recordings the listener saves with **“Save for offline
  listening”** (only where the uploader allows it) are stored by the website
  in on-device storage — IndexedDB inside the app's WebView2 profile
  (`lib/player/offline-library.ts`, 100 MB per track / 500 MB total caps).
  The site's service worker (`public/sw.js`) serves the offline shell
  without a connection, so the app opens to **Offline recordings** with no
  network. Saved recordings survive app restarts and updates because the
  app profile is persistent app data.
- **Media controls:** the website already wires the Media Session API
  (`app/player/player-shell.tsx`), so Android shows lock-screen/notification
  controls and Windows shows media-overlay + hardware media-key controls
  while a nasheed plays.
- **Desktop (Windows) local library:** the Tauri app is a proper offline
  media player, not just a website wrapper. Its main window is a local
  player UI that opens instantly with no network: it scans your Music
  folder (and any folders you add) for audio files, reads each file's
  title/artist/album/duration tags (`lofty`), and streams them locally
  through a token-protected loopback HTTP media service with HTTP Range
  support so seeking works. Play/pause, seek, volume, shuffle, repeat, sleep
  timer, search and playlist are native player controls, with Windows media-overlay
  / media-key support via the Media Session API. The website is one click
  away in a separate **Online Library** window.
- **Android native library:** the Android app is a proper offline media
  player too. It reads the device music library through MediaStore (every
  music file on the phone/SD card, with title/artist/album/duration),
  plays it with ExoPlayer from a MediaSessionService foreground service —
  so playback continues in the background with lock-screen and
  notification controls — and the website lives in an in-app
  **Online Library** window. Like the desktop player, the library needs
  no connection; only the Online Library window does.
- **Pro player features:** desktop has a 3-pane layout (navigation,
  Home shelves/library, Queue·Lyrics·EQ·Playback panel), custom
  playlists with track context menus, synced lyrics (embedded tags or
  `.lrc` sidecars), a 5-band equalizer, crossfade/gapless/speed, a
  waveform seekbar, play stats with Recently/Most played shelves,
  drag-and-drop import, theatre mode and a mini-player. Android has an
  expanded immersive player (tap the artwork) with a large visualizer
  and a queue bottom sheet, on top of the same themes/visualizers.
- **Appearance & visualizer (both players):** three restrained themes
  (Graphite, Midnight, Light) and three audio visualizers (Spectrum,
  Waveform, Mirror), with flat surfaces, subtle 1px dividers and an
  intentionally quiet idle state. The visualizer rests when playback is
  stopped and responds to audio while playing. Favorites, library sorting
  and (on desktop) a theatre mode with a large stage are included too.
  Settings persist on the device.
- **First launch must be online** (same as installing the PWA): the site,
  its service worker and the sign-in session have to load once. After that,
  offline playback works without a connection. Each shell also bundles a
  small local fallback page explaining this if the very first load fails.

### Security posture

The remote website gets **no native bridge**:

- Android (native player): the player UI is native Android views; the
  Online Library activity is a plain WebView with JavaScript enabled for
  the site and no JavaScript bridge added, served over HTTPS.
- Windows/Tauri: the capability file
  ([`apps/desktop/src-tauri/capabilities/default.json`](../apps/desktop/src-tauri/capabilities/default.json))
  applies to the local player window only. The online window is not listed,
  so website content cannot invoke Tauri commands (the player's own
  scan/pick/stream commands are registered in Rust and callable only by
  the local player page; its loopback media service requires a per-launch
  token and serves supported audio extensions). Off-site main-frame
  navigations in the online window
  (other than Google/GitHub sign-in) are handed to the system browser.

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
`ISLAMICLIB_WEB_URL`; the local scripts use the placeholder host unless you also set
`ISLAMICLIB_WEB_HOST` — otherwise deep links point at the placeholder host
and simply stay inert). For Android to *verify* those
links, the deployed site's `/.well-known/assetlinks.json` must list the app
package (`app.islamiclib.player`) and your signing certificate fingerprint —
set `ANDROID_TWA_PACKAGE_NAME=app.islamiclib.player` and
`ANDROID_TWA_SHA256_FINGERPRINTS=…` on the website deployment (see
[MOBILE_APP.md](./MOBILE_APP.md)); the variable name is historical, the
route serves any Android package.

## Building Android (APK / AAB)

The Android app is a native Kotlin player (Media3/ExoPlayer): it scans the
device media library via MediaStore, plays offline with background-service
playback and lock-screen controls, and opens the website in an in-app
Online Library window. No Node.js or Capacitor is involved.

### Easiest: one-click script (Windows)

Install [Android Studio](https://developer.android.com/studio) (free;
includes the JDK and Android SDK — in Android Studio's SDK Manager, install
**Android 15 / API 35**), then double-click:

```text
apps\mobile\build-apk.bat
```

It finds the SDK/JDK, builds, and leaves **`IslamicLib-debug.apk`** in
`apps/mobile/` ready to copy to a phone. On macOS/Linux use
`apps/mobile/build-apk.sh` instead (needs JDK 17 + the SDK installed).

### No-build alternative: PWABuilder (website APK from your live site)

If your website is already deployed on HTTPS and you only want the website
as an installable app (not the native player), you can generate that with
PWABuilder without installing anything locally:

1. Go to [pwabuilder.com](https://www.pwabuilder.com) and enter your site URL.
2. Choose **Package for stores → Android**, sign in with a Microsoft account
   if prompted, and download the generated APK/AAB.
3. That package is a Trusted Web Activity (TWA) wrapping the same site —
   see [MOBILE_APP.md](./MOBILE_APP.md) for the `assetlinks.json` setup that
   removes the browser address bar.

### Manual build

Prerequisites: JDK 17, Android SDK platform 35 + build-tools (both via
Android Studio or the standalone command-line tools).

```bash
cd apps/mobile
export ISLAMICLIB_WEB_URL=https://your-domain
./gradlew assembleDebug     # debug APK (installable, debug-signed) — quickest test
./gradlew bundleRelease     # release AAB (needs a signing keystore, below)
```

The debug APK lands at
`app/build/outputs/apk/debug/app-debug.apk` — copy it to a phone (or
install with `adb install app-debug.apk`) to test. On first launch the app
asks for the music permission so it can build your offline library from
the files already on the device.

### Release signing (Google Play / proper release APK)

`apps/mobile/app/build.gradle.kts` reads signing configuration from the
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
./gradlew bundleRelease   # signed AAB in app/build/outputs/bundle/release/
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

Tauri 2 uses the WebView2 runtime already built into Windows 10/11, so the
installer is only a few MB and the app stays light on resources — unlike an
Electron app, which bundles a full Chromium (~80 MB installer). The
trade-off is a heavier one-time dev setup (Rust).

### Easiest: one-click script

Install [Node.js 22 LTS](https://nodejs.org) and
[Rust](https://rustup.rs) (default stable toolchain), then double-click:

```text
apps\desktop\build-windows.bat
```

It checks both prerequisites, installs npm dependencies, bakes in
`ISLAMICLIB_WEB_URL`, builds, and opens the bundle folder containing the
NSIS setup `.exe` and the `.msi`.

### Manual build

Prerequisites: Node.js 22+, Rust stable (via
[rustup](https://rustup.rs)). WebView2 is preinstalled on Windows 10/11; on
older systems the installer can download its bootstrapper. Building the
Windows installers requires a Windows machine — the GitHub Actions workflow
uses a `windows-latest` runner.

```bat
cd apps\desktop
set ISLAMICLIB_WEB_URL=https://your-domain
npm install
npm run build    :: NSIS setup .exe + .msi in src-tauri\target\release\bundle\
npm run dev      :: run the shell against a local website dev server
```

Notes:

- The first build compiles the Rust shell and downloads crates, so it needs
  internet and a few minutes; later builds are fast.
- The player scans MP3, WAV, OGG/Opus, FLAC, M4A, AAC and WMA files.
  Playback uses WebView2's built-in codecs, which cover most files; a few
  formats (notably WMA and some AAC profiles) may refuse to play and show
  an error in the player instead of failing silently.
- The app is not code-signed by default, so Windows SmartScreen shows a
  “more info → Run anyway” prompt on first install. To remove it, sign the
  `.exe`/`.msi` with an Authenticode certificate — optional for direct
  distribution.
- The same Tauri project also builds macOS/Linux bundles if ever needed;
  only Windows targets are enabled in `tauri.conf.json` today.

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
the NSIS setup `.exe` (and/or `.msi`) and/or `IslamicLib-debug.apk`, then point the
website at them:

```
NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL=https://github.com/<owner>/<repo>/releases/download/v0.1.0/IslamicLib_0.1.0_x64-setup.exe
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
- **Background playback:** Android uses a proper Media3
  MediaSessionService foreground service, so playback continues with the
  screen off and survives the activity being destroyed (the system can
  still kill it under extreme memory pressure, as with any media app).
  On Windows, playback follows the WebView2 page; closing the window
  stops it.
- **iOS** is intentionally not included: Apple requires a Mac + Xcode and
  restricts browser-wrapper apps; the installable PWA (`/app`) covers iOS
  for now. See [MOBILE_APP.md](./MOBILE_APP.md).

## Project layout

```text
apps/
  mobile/                  Native Android player (Kotlin + Media3)
    build-apk.bat/.sh      one-click APK build (Windows / macOS+Linux)
    build.gradle.kts       app id, site URL (ISLAMICLIB_WEB_URL), signing hooks
    app/src/main/java/app/islamiclib/player/
      MainActivity.kt      library list + transport controls (MediaStore)
      PlayerService.kt     MediaSessionService + ExoPlayer (background play)
      OnlineActivity.kt    in-app website window (Online Library)
      TrackLoader.kt       MediaStore music-library queries
  desktop/                 Tauri 2 Windows app
    build-windows.bat      one-click installer build (Windows, needs Node + Rust)
    ui/                    local player UI (index.html, app.js, styles.css)
    src-tauri/
      tauri.conf.json      window/bundle config (NSIS + MSI, icons)
      src/lib.rs           folder scanning + tags, loopback audio server,
                           lazy online window; closing player exits
      capabilities/        IPC permissions (player window only — none for the site)
      icons/               .ico/.icns/.png generated from public/brand/icon-512.png
.github/workflows/native-apps.yml   optional CI build (needs Actions minutes)
```
