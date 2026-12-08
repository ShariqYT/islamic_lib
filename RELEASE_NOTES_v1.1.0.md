## IslamicLib v1.1.0 — Official Production Release (Web, Windows Desktop & Android)

Welcome to **IslamicLib v1.1.0**, an update to the nasheed player, Qur'an reader and daily worship tools across Windows, Android and the Web. The changes since v1.0.0 are detailed below, followed by a complete commit-level list.

---

### Downloads & Installers

| Platform | File / Link | Architecture & Requirements |
| :--- | :--- | :--- |
| **Windows Desktop (Installer)** | `IslamicLib-Windows-Setup.exe` | Windows 10 / 11, 64-bit (NSIS) |
| **Windows Desktop (MSI)** | `IslamicLib-Windows.msi` | Windows 10 / 11, 64-bit |
| **Android App (APK)** | `IslamicLib-Android-latest.apk` | Android 8.0+; verify the built APK's supported architectures before installing |
| **Web & PWA** | [islamiclib.vercel.app](https://islamiclib.vercel.app) | Current web version |
| **Download Center** | [islamiclib.vercel.app/app](https://islamiclib.vercel.app/app) | Installer availability and instructions |

---

### Availability & Verification

- **Source:** the `v1.1.0` tag identifies the source for this release.
- **Installers:** Android APK, Windows MSI and Windows setup EXE are attached to this release. Installer signing, build provenance and on-device behavior have not been independently verified here. CI's previous native build did not start because of a GitHub Actions billing/spending restriction. Older release entries and source tags remain, but their assets are removed once the latest release has all three installers and its manifest.
- Android's Windows build and real-device GPS, permission, sensor, compass calibration, playback, gestures and responsive layouts have **not** been validated in this environment. Prayer times are calculations, not guaranteed local mosque schedules; compare them with a trusted local timetable. Location precision depends on device permission and signal; compass readings can be magnetic-only or inaccurate.
- The production `/sitemap/playlists.xml` endpoint has returned HTTP 500; its cause is still under investigation. Other sitemap and discoverability improvements are included, but that endpoint is not confirmed fixed.

---

### What's New in v1.1.0

#### 1. Android Player (`apps/mobile-rn`)

- Redesigned mobile screens, startup splash, onboarding and guided tour; rounded artwork and controls, a draggable mini-player seek bar, wrapping Dhikr options and a cleaner app shell. Bug reporting is available from Home, Settings and the command palette.
- Improved notch insets, large Qur'an text layout, Android search-field styling, chip-row scrolling and pager gesture coordination; fixed the mini-player hook crash. Player slides from the bottom, touch targets are larger, and player, car mode and shell layouts adapt to smaller screens and tablets. Rotation is enabled.
- Signed-out identity is no longer fabricated. Account settings include native profile, security, digest and notifications; library, reminders, creator studio, support and profile photo still open the website rather than offering full native desktop parity.
- All Recordings pages through the published catalogue; Trending has its own view. Missing trending data is reported rather than silently substituting recent tracks. Removed showcase tracks and simulated audio playback; unavailable sources and failed requests are surfaced.
- Prayer times are calculated on-device from the same foreground location fix as Qibla using configurable calculation method and Asr school. The UI displays coordinates, reported accuracy, approximate permission and device time zone, and offers retry/settings. Times may be unavailable at high latitudes.
- Qibla uses the platform heading from the magnetometer and accelerometer without depending on the gyroscope. Missing headings and magnetic-only readings are identified; unreliable synthetic fallback headings were removed. Actual accuracy depends on the device and calibration.
- The Qur'an reader no longer displays Al-Fatihah as a fallback for other surahs or translations; downloaded and cached chapters are validated for identity and completeness, errors are displayed, and stale requests are ignored. New installs start without preselected bookmarks. The generic reflection mislabeled as Tafsir and the unsupported Ibn Kathir claim were removed.
- Unsupported Android equalizer controls are no longer presented as functional; the animated visualizer is identified as decorative rather than live audio analysis. Listening statistics no longer add a complete recording's duration on top of interval counts; storage errors are shown instead of fabricated zeroes.
- Playback position was moved out of React context, visualizer frames budgeted, battery-saver effects reduced, autosaves throttled and long lists virtualized. Native/web preview components were separated where needed.

#### 2. Windows Desktop Player (`apps/desktop`)

- Playback, queue, audio, player UI, library, search, power modes, worship and settings received a broad enhancement pass, including mini-player and selection improvements.
- Fixed toast/popover overlap, shift-click selection, Qibla compass display, Dhikr studio, formatted release notes and theme-aware startup. Downloads search updates instantly. Sample recordings are limited to browser preview; the native library starts empty.
- Playback progress updates are capped and pause when playback or the window is inactive. The updater recommends the MSI and checks for available release files.

#### 3. Web Platform, Discoverability & Security

- Added and improved sitemap index and grouped sitemaps, robots, RSS, `llms.txt`, structured data, canonical/hreflang metadata, webmaster verification and PWA metadata. Production URL resolution no longer advertises localhost. Search Console and Bing compatibility fixes include self-referencing locale canonicals and private-page noindex handling.
- The download centre recommends the MSI, verifies availability before same-browser downloads, and explains unavailable/private assets rather than presenting dead links.
- Added origin checks for state-changing API routes and regression coverage, security headers and private-surface noindex. Restricted desktop bridge hosts, request headers, cookies and media paths, and validated native media URLs.
- Added Vercel Hobby cost controls for release metadata, social cards and Hisn proxy caching, image optimization and function configuration. Updated Next.js cache-component route configuration and root TypeScript exclusions.

#### 4. Builds & Release Tooling

- Android release tooling now selects an appropriate CMake/Ninja for Windows long paths, accepts CMake 4.1.2 and checks dependency compatibility. It uses RAM-aware build limits and defaults to one ABI, and fixes Windows batch redirection errors. Reanimated and Worklets are pinned to compatible Expo SDK versions.
- Android builds preflight installed dependencies, config plugins and npm lockfile consistency; the unused mobile pnpm lockfile was removed. Run `npm install` in `apps/mobile-rn` after pulling dependency changes. Existing native Android projects require Expo prebuild to apply configuration changes; back up manual native edits first. See `docs/RELEASING.md` for build and publishing instructions.
- Version-bump and release metadata tooling was improved. Older release assets are retained until the latest release has all three installers and the manifest. Legal, author and repository metadata and commit guidance were updated. After the v1.1.0 source tag, PRs #36–#39 updated release notes and made asset cleanup verify the latest release and required files, avoid debug APK substitution, and support older GitHub CLI versions. These release tooling changes are on main, not in the v1.1.0 tagged source.

### Complete Commit-Level Changes Since v1.0.0

The following list covers every non-merge commit from v1.0.0 through PR #35. PR #36 updates these release notes and the fallback summary; merge commits combine the listed changes. Earlier release and version-related commits listed here describe the history, not additional current releases.

- `81191b4` chore(release): update latest.json for v1.0.0
- `3d9ed08` fix(build): remove incompatible route segment configs for Next.js 16 cacheComponents and exclude apps from root tsconfig
- `3117cf8` Updated PNPM
- `8444265` fix: update portfolio URL to https://shariqmohammad.vercel.app across all platforms
- `7aaed88` chore(release): bump latest release to v1.0.1 and flatten /api/releases/latest payload for in-app update checks
- `2ba47d2` feat(release): add scripts/bump-version.cjs and sync live release back to v1.0.0
- `1d4d4a7` chore(legal): add All Rights Reserved LICENSE, NOTICE, humans.txt and author metadata
- `73f4433` feat(desktop): comprehensive Windows desktop playback, UI, search, queue, power mode & audio upgrades
- `2d3ae77` fix(desktop): pass mode/power/material in reapplyWindowEffects and add instant search on DownloadsPage
- `d4713b8` feat(desktop): provide sample recordings in browser live preview while keeping native Tauri library empty on start
- `3852612` fix(desktop): resolve toast/popover overlap, shift-click selection, qibla SVG compass, dhikr studio, markdown release notes, and theme-aware startup sequence
- `e1e83de` feat(mobile-rn): enable web preview support for exact React Native Android app
- `147a441` fix(mobile-rn): isolate native PagerView and DraggableFlatList via .native/.web components for web preview
- `c59f622` feat(mobile-rn): redesign Android UI for 15-screen showcase & port desktop parity improvements
- `8338dfe` feat(mobile-rn): show startup splash on boot and reset default appearance to Obsidian Deep Purple
- `6a8c491` fix(mobile-rn): Apple-rounded corners, Dhikr pill wrapping, MiniPlayer seek bar, rich Onboarding + Guided Tour, remove sparkles/hand icons
- `574bd5f` fix(mobile-rn): remove top ChromeBar header section from Android app shell
- `f306010` feat(mobile-rn): wire Bug Report (ReportDialog + GitHub Issues) in Home header, Settings, and Command Palette
- `79f9ff7` perf(android,desktop): decouple playback clock from React state, budget visualizer frames, drop blur/overdraw in power-saver, virtualize long lists, slim icon bundle
- `bbb8a10` security(api,desktop,android): require verified origin on every mutation route, add CSP and cross-origin isolation headers, allow-list outbound hosts and headers in the Tauri bridge, confine media/download paths, filter media URLs, add regression tests
- `07ad140` perf(web): cache release metadata and OG cards, disable image optimisation, pin one region with bounded function time, harden hisn proxy caching; feat(app): recommend MSI, verify downloads and disable buttons with a reason when the asset is private or missing
- `3eee332` release(v1.1.0): bump versions across web, desktop and Android; add v1.1.0 release notes; strip stale installers from older releases in both release paths
- `b1e2714` chore(android): bump versionCode to 2 for the v1.1.0 APK; note the Actions billing prerequisite in the release guide
- `d3bbd10` fix(release): keep older installers until the new tag carries its own; use gh release list --json safely
- `2f347a6` chore(repo): pin the authoritative commit identity and stop tracking the generated AGENTS.md
- `0eb69e8` feat(seo): dynamic sitemaps, robots, llms.txt, RSS, JSON-LD and hreflang metadata
- `44b9661` fix(seo): verify cleanly in Google Search Console and Bing Webmaster Tools
- `d0d9ddc` fix(seo): never advertise a localhost origin from a deployed build
- `4ba4ddd` fix(mobile): pin reanimated and worklets to the SDK 58 versions
- `e9fd58a` fix(mobile): build one ABI by default and stop over-committing memory
- `e7f9858` fix(mobile): size the Android build from installed RAM (8 GB machines)
- `86b5fe5` fix(mobile): stop cmd eating the digits in "echo key=1>>file"
- `edf121e` fix(mobile): use a CMake whose ninja supports paths past 260 characters
- `ce353e9` fix(mobile): accept CMake 4.x, and warn when a dependency would break on it
- `d99df17` - Updated Packages
- `f919c28` fix(mobile): nine reported Android defects
- `ffa1bd1` feat(mobile): fetch the whole catalog for All, give Trending its own page
- `cbbe619` fix(mobile): remove the orphaned pnpm lockfile from apps/mobile-rn
- `33a9e19` fix(mobile): fail fast when node_modules is stale instead of inside Gradle
- `60d6bc1` fix(mobile): fit controls and improve qibla heading
- `b97f91e` feat(mobile): add account security and notifications
- `abce0d7` fix(mobile): improve gestures and responsive player layout
- `31bef5c` feat(mobile): calculate prayer times from device location
- `d3369a6` fix(mobile): remove fabricated data and verify compass sources

---

### Built By
**Mohammad Shariq**<br>
Website: [https://shariqmohammad.vercel.app](https://shariqmohammad.vercel.app) · GitHub: [@ShariqYT](https://github.com/ShariqYT) · LinkedIn: [mohd-shariq-sheikh](https://www.linkedin.com/in/mohd-shariq-sheikh/)
