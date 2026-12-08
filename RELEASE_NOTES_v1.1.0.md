## IslamicLib v1.1.0 — Official Production Release (Web, Windows Desktop & Android)

Welcome to **IslamicLib v1.1.0**, an update to the nasheed player, Qur'an reader and daily worship tools across Windows, Android and the Web. The changes since v1.0.0 are detailed below.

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

---

### Built By
**Mohammad Shariq**<br>
Website: [https://shariqmohammad.vercel.app](https://shariqmohammad.vercel.app) · GitHub: [@ShariqYT](https://github.com/ShariqYT) · LinkedIn: [mohd-shariq-sheikh](https://www.linkedin.com/in/mohd-shariq-sheikh/)
