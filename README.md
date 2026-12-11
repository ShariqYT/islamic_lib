<div align="center">

# IslamicLib

**A Calm, Vocal-First Nasheed Library, 114-Surah Qur'an Reader & Daily Worship Companion**  
Available on the **Web**, **Windows Desktop (10/11)**, and **Android (8.0+)**

[![Live Website](https://img.shields.io/badge/Website-islamiclib.vercel.app-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://islamiclib.vercel.app)
[![Download Apps](https://img.shields.io/badge/Download-Windows%20%26%20Android%20v1.0.0-6366f1?style=for-the-badge&logo=github&logoColor=white)](https://islamiclib.vercel.app/app)
[![Version](https://img.shields.io/badge/Release-v1.0.0%20Production-f59e0b?style=for-the-badge)](https://github.com/ShariqYT/islamic_lib/releases)
[![Built By](https://img.shields.io/badge/Built%20by-Mohammad%20Shariq-ec4899?style=for-the-badge)](https://shariqmohammad.vercel.app)

[**Listen on the Web →**](https://islamiclib.vercel.app) · [**Download Windows & Android Apps →**](https://islamiclib.vercel.app/app) · [**Read the Qur'an →**](https://islamiclib.vercel.app/quran) · [**Prayer & Worship Tools →**](https://islamiclib.vercel.app/reminders)

</div>

---

## Overview

**IslamicLib** is an end-to-end Islamic audio, Qur'an, and worship platform designed as a distraction-free listening room. Unlike generic streaming platforms cluttered with ads and unrelated recommendations, IslamicLib brings together:

1. **Curated Nasheed & Vocal Catalog** — Stream vocal-only, daff, and traditional recordings, mood stations (*Calm, Sleep, Focus, Kids, Ramadan, Eid*), and synced timed lyrics (`LRC`) in English, Urdu, and Arabic.
2. **Complete 114-Surah Qur'an Reader** — Uthmani script, word-by-word meanings, 10 translations, 21 classical & contemporary Tafsirs, verse-by-verse recitation by Mishary Rashid Alafasy, memorization mode, and a Khatam planner.
3. **Daily Worship & Remembrance Suite** — On-device Sunni/Hanafi prayer times, live Qibla compass, Hisn al-Muslim / Qur'anic du'as, interactive dhikr counter, Ramadan Suhoor/Iftar countdown, Zakat calculator, and background reminders.
4. **Native Windows Desktop & Android Players** — Built-in **5-band Equalizer**, **6-mode real-time Audio Visualizer**, pitch-corrected playback speeds (`0.25×–2.0×`), offline downloads, **Car Mode (Driving UI)**, **WearOS / Watch media controls**, and **IslamicLib Connect** cross-device handoff.

---

## Download & Listen Anywhere

| Platform | Package / Access | Highlights | Link |
| :--- | :--- | :--- | :--- |
| **Web & PWA** | Browser / Installable Web App | Instant streaming, Qur'an reader, worship suite, offline IndexedDB vault, Chromecast & AirPlay | [**islamiclib.vercel.app**](https://islamiclib.vercel.app) |
| **Windows Desktop** | `.exe` (NSIS Setup) & `.msi` (64-bit Windows 10/11) | Local folder scanner + cloud catalog, 5-band EQ, 60–360fps 6-mode Visualizer, Zen mode, Audio Output & Cast router | [**Download for Windows**](https://islamiclib.vercel.app/app) |
| **Android App** | `.apk` (Android 8.0+ ARM64 / x86_64) | Sustained background playback, hardware 5-band Equalizer, 6-mode Visualizer, Car Mode, WearOS controls, offline downloads | [**Download Android APK**](https://islamiclib.vercel.app/app) |

> **Automatic Updates:** Both the Windows Desktop app and Android app include a built-in **Check for updates** tool under **Settings → About & Updates** that queries the latest official release and downloads updates with one click.

---

## 1. The IslamicLib Website (`islamiclib.vercel.app`)

* **Explore, Trending & Mood Stations (`/explore`, `/trending`, `/stations`)** — Filter by performance style (*Vocals only, With daff*), mood (*Calm, Sleep, Focus, Kids*), language (*Arabic, Urdu, English, Turkish, Farsi, Bengali, Indonesian*), or occasion (*Ramadan, Eid*).
* **Multilingual Interface (`/en`, `/ur`, `/ar`)** — Full right-to-left (RTL) layout and typography for Urdu (Nastaliq) and Arabic alongside English.
* **Arabic & Diacritic-Aware Search (`/search`)** — Searches titles, transliterations, reciters, albums, and approved lyrics with normalized Arabic/Urdu fuzzy matching.
* **114-Surah Qur'an Reader (`/quran`)**:
  * Uthmani script with adjustable Arabic typography (`Amiri Quran`) and word-by-word glosses.
  * **10 Translations**: English, Urdu, Bengali, Indonesian, Turkish, French, Spanish, Russian, Swedish, and Chinese.
  * **21 Tafsirs**: Integrated classical and contemporary commentaries per ayah.
  * **Audio Follow-Along**: Verse-by-verse recitation with automatic highlighting, auto-scroll, loop/memorization mode, bookmarks, and shareable verse cards.
* **Worship, Ramadan & Reminders (`/reminders`, `/ramadan`)**:
  * **Prayer Times**: Calculated on-device with Hanafi Asr default (switchable to Shafi'i/Maliki/Hanbali) and major Sunni calculation authorities.
  * **Live Qibla Compass**, **Dhikr Counter**, **Umm al-Qura Hijri Calendar**, **Suhoor & Iftar Countdown**, and **Web Push / `.ics` Calendar Reminders**.
* **Personal Library & Offline Vault (`/library`, `/offline`, `/history`)** — Save favorites, build public or private playlists, sync playback position across devices, and store offline-permitted recordings locally.
* **Creator Studio & Sadaqah Jar (`/creator`, `/upload`)** — Verified creator profiles, direct presigned audio/artwork uploads, AI-assisted timed-lyric generation, listening analytics, and direct creator support (UPI QR & donation links).

---

## 2. IslamicLib for Windows Desktop (`apps/desktop`)

Built with **Tauri 2 (Rust)** + **React 19** + **Web Audio DSP**, the Windows app combines a lossless local music player with the full IslamicLib cloud ecosystem:

* **Hybrid Local + Cloud Library** — Point IslamicLib at any local folder on your PC (`FLAC`, `MP3`, `WAV`, `M4A`, `OGG`, `OPUS`) to index your personal nasheed collection alongside the online streaming catalog and offline account downloads.
* **5-Band Parametric Equalizer** — `60 Hz`, `230 Hz`, `910 Hz`, `3.6 kHz`, and `14 kHz` biquad filters (`-12 dB` to `+12 dB`) with 8 vocal-tuned presets (*Flat, Nasheed, Warm Vocal, Clarity, Deep Bass, Soft Highs, Spoken Word, Night*) plus custom slider shaping.
* **6-Mode 60–360fps Live Audio Visualizer** — Real-time *Spectrum*, *Waveform*, *Circular*, *Bars*, *Orb*, and *Ribbons* visualizers with automatic monitor refresh-rate detection (`60 Hz` up to `360 Hz`) and quality presets.
* **16 Atmospheres & 4 Surface Materials** — Choose from 16 curated dark and light themes (*Watermelon, Midnight, Obsidian, Aurora, Dune, Paper, Rose, Ocean, Amethyst, Forest, Mist, Ivory, Indigo, Ember, Mint…*) and 4 surface finishes (*Acrylic, Mica, Velvet, Glass*).
* **Centered Zen Mode (`Z`)** — Full-screen, distraction-free listening room with centered track typography, synced lyrics, and ambient visualizer.
* **Natural Pitch-Corrected Speed (`0.25× – 2.0×`) & Session Persistence** — Hardware-clocked playback rates without robotic artifacts, and instant resume of your exact track, queue, and timestamp when reopening the app.
* **IslamicLib Connect, Audio Output Router & OS Media Session** — Switch between Headphones, Speakers, Bluetooth, HDMI, or USB DACs inside the app, cast wirelessly, control playback via Windows System Media Transport Controls (SMTC) / keyboard media keys, and hand off playback to your Android phone or browser.

---

## 3. IslamicLib Player for Android (`apps/mobile-rn`)

Built with **React Native 0.81 (Expo 54)** + **Custom Native Kotlin AudioFx**, the Android player brings every desktop capability to your phone, car, and watch:

* **Native 5-Band Hardware Equalizer (`AudioFx`)** — Binds directly to Android's hardware `android.media.audiofx.Equalizer` on the active audio session with all 8 desktop presets and interactive band sliders.
* **6-Mode Live Visualizer on Mobile** — Smooth 60fps *Spectrum, Waveform, Circular, Bars, Orb,* and *Ribbons* visualizers right inside Now Playing.
* **Sustained Background Playback, Lock-Screen & WearOS Controls** — Foreground media service with lock-screen artwork, +/-15s seek buttons, Bluetooth AVRCP metadata, and **WearOS / Smartwatch** wrist controls.
* **Full-Screen Car Mode (Driving View)** — Dedicated high-contrast automotive interface with oversized touch targets (`Play/Pause`, `-15s`, `+15s`, `Prev`, `Next`, `Speed`, `Repeat`) for safe in-car listening alongside Android Auto & Bluetooth head-units.
* **IslamicLib Connect (Phone ↔ Desktop ↔ Web Handoff)** — Push your current phone playback to your Windows PC or pull your active desktop session to your phone at the exact second.
* **Offline Downloads, Timed Lyrics, Qur'an & Worship** — Save tracks for airplane/offline listening, follow auto-scrolling timed lyrics, read all 114 surahs, and track prayer times, Qibla, Zakat, and Hisn al-Muslim on the go.

---

## 4. Built By & Copyright

Designed, architected, and engineered by **Mohammad Shariq**:

* **Portfolio & Website**: [https://shariqmohammad.vercel.app](https://shariqmohammad.vercel.app)
* **GitHub**: [https://github.com/ShariqYT](https://github.com/ShariqYT)
* **LinkedIn**: [https://www.linkedin.com/in/mohd-shariq-sheikh/](https://www.linkedin.com/in/mohd-shariq-sheikh/)

**Copyright © 2026 Mohammad Shariq. All Rights Reserved.**
All source code, UI/UX designs, audio engines, and the **IslamicLib** name and branding are the exclusive intellectual property of **Mohammad Shariq**. Viewing the code for portfolio review and downloading official releases for personal use are permitted; unauthorized copying, redistribution, rebranding, or commercial use is strictly prohibited. See [`LICENSE`](./LICENSE) and [`NOTICE`](./NOTICE).

---

<details>
<summary><strong>5. For Developers — Architecture, Local Setup & Release Pipeline (Click to Expand)</strong></summary>

<br />

### Tech Stack & Architecture

| Layer | Technologies |
| :--- | :--- |
| **Web Platform (`/app`, `/lib`)** | Next.js 16.4 (App Router, Turbopack), React 19, TypeScript, Radix UI, CSS Design System, MongoDB Atlas, Auth.js, Cloudflare R2 (presigned private media), Web Push (`VAPID`), Gmail SMTP, Vitest, Playwright |
| **Windows Desktop (`/apps/desktop`)** | Tauri 2 (Rust), React 19, Vite 8, Zustand, Framer Motion, GSAP, Web Audio API (5-band Biquad EQ + AnalyserNode), Reqwest cookie-jar bridge, NSIS (`.exe`) & WiX (`.msi`) |
| **Android App (`/apps/mobile-rn`)** | React Native 0.81, Expo 54, TypeScript, `expo-audio`, Custom Expo Native Module (`modules/audiofx` in Kotlin wrapping `android.media.audiofx.Equalizer`), `react-native-svg`, `AsyncStorage` |

### Repository Layout

```text
islamic_lib/
├── app/                        # Next.js 16 App Router (multilingual [lang] pages & REST API routes)
│   ├── [lang]/                 # Public, Library, Qur'an, Reminders, Ramadan, Creator & Admin UI
│   └── api/                    # Auth, catalog, media, player state, releases & moderation APIs
├── apps/
│   ├── desktop/                # Windows Desktop player (Tauri 2 + Rust + React 19)
│   │   ├── src/                # UI, 5-band EQ, 6-mode Visualizer, ConnectDialog & UpdateChecker
│   │   ├── src-tauri/          # Rust backend, local folder scanner, HTTP/cookie & loopback proxy
│   │   └── build-windows.bat   # One-click local Windows .exe + .msi builder
│   └── mobile-rn/              # Android player (React Native + Expo 54 + Kotlin AudioFx)
│       ├── modules/audiofx/    # Native Android hardware 5-band Equalizer module
│       ├── src/                # Screens, NowPlayingModal, EqPanel, AudioVisualizer, CarMode & Updater
│       ├── build-android.bat           # One-click debug APK build (MuMu / emulator)
│       └── build-android-release.bat   # One-click standalone production Release APK build
├── lib/                        # Database models, auth, R2 storage, i18n, search & GitHub release sync
├── public/releases/latest.json # Release manifest synced with GitHub Releases
├── publish-release.bat         # Zero-Actions-minutes local release publisher (gh release upload)
└── .github/workflows/          # Quota-safe CI/CD workflows
```

### Local Development

#### 1. Web Platform
Requirements: **Node.js 22.12+** and **pnpm 12**.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

The pnpm lockfile applies a small patch to Next.js 16.5.1's development route watcher: it watches the website's `app` directory without mistaking the sibling `apps` directory for a child. Keep `patches/next@16.5.1.patch` when installing; review or remove it when upgrading Next.js. It does not disable the desktop or mobile projects or change production behavior.

* `pnpm lint` — Run ESLint
* `pnpm test` — Run Vitest unit & business-rule tests
* `pnpm build` — Build production Next.js bundle

#### 2. Windows Desktop App (`apps/desktop`)
Requirements: **Node.js 22 LTS** and **Rust (stable)**.

```bash
cd apps/desktop
npm install
npm run dev     # Live desktop development window
npm run build   # Builds NSIS (.exe) and MSI (.msi) installers
```
Or double-click **`apps/desktop/build-windows.bat`** on Windows.

#### 3. Android App (`apps/mobile-rn`)
Requirements: **Node.js 22 LTS**, **JDK 17 (Temurin)**, and **Android SDK (API 35)**.

```bash
cd apps/mobile-rn
npm install
npx expo start
```
Or run **`apps/mobile-rn/build-android-release.bat`** on Windows to build the standalone production APK (`dist-releases/IslamicLib-Android-latest.apk`).

### Publishing a New Release (0 GitHub Actions Minutes or Automated CI)

* **Option A — Local Zero-Minutes Publisher (Recommended when Actions quota is paused)**:
  1. Run `apps\desktop\build-windows.bat` (stages `IslamicLib-Windows-Setup.exe` and `IslamicLib-Windows.msi`).
  2. Run `apps\mobile-rn\build-android-release.bat` (stages `dist-releases\IslamicLib-Android-latest.apk`).
  3. Run **`publish-release.bat <version>`** in the repo root — it checks the build markers, updates `public/releases/latest.json`, and uploads via `gh release`. **It can replace assets for the same tag and deletes older release assets after verification.**
* **Option B — Automated GitHub Actions (`.github/workflows/native-apps.yml`)**:
  * When a new GitHub Release is published without binaries attached (or triggered via `workflow_dispatch`), GitHub Actions automatically stamps the version, compiles the Windows `.exe`/`.msi` and Android `.apk`, and attaches them to the release.
  * Both the website's `/app` page and the in-app **Check for updates** buttons in Desktop and Android immediately serve the new release.

</details>
