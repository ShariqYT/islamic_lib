## IslamicLib v1.0.0 — Official Production Release (Web, Windows Desktop & Android)

Welcome to the official **v1.0.0 production release** of **IslamicLib** — a calm, vocal-first nasheed streaming platform, local lossless audio player, 114-surah Qur'an reader, and daily worship companion across **Windows 10/11**, **Android 8.0+**, and the **Web**.

---

### Downloads & Installers

| Platform | File / Link | Architecture & Requirements |
| :--- | :--- | :--- |
| **Windows Desktop (Installer)** | `IslamicLib-Windows-Setup.exe` | Windows 10 & 11 (64-bit, NSIS Setup) |
| **Windows Desktop (MSI)** | `IslamicLib-Windows.msi` | Windows 10 & 11 (64-bit, MSI Package) |
| **Android App (APK)** | `IslamicLib-Android-latest.apk` | Android 8.0+ (`arm64-v8a`, `armeabi-v7a`, `x86_64`) |
| **Web & PWA** | [https://islamiclib.vercel.app](https://islamiclib.vercel.app) | Chrome, Edge, Safari, Firefox (Desktop & Mobile) |
| **Download Center** | [https://islamiclib.vercel.app/app](https://islamiclib.vercel.app/app) | Auto-synced release installers & instructions |

---

### What's New in v1.0.0

#### 1. Windows Desktop Player (`apps/desktop`)
* **Hybrid Local + Cloud Library**: Index local audio folders (`FLAC`, `MP3`, `WAV`, `M4A`, `OGG`, `OPUS`) alongside the online IslamicLib catalog and offline account downloads.
* **5-Band Parametric Equalizer**: `60 Hz`, `230 Hz`, `910 Hz`, `3.6 kHz`, and `14 kHz` biquad filters (`±12 dB`) with 8 vocal-tuned presets (*Flat, Nasheed, Warm Vocal, Clarity, Deep Bass, Soft Highs, Spoken Word, Night*).
* **6-Mode 60–360fps Live Audio Visualizer**: *Spectrum, Waveform, Circular, Bars, Orb,* and *Ribbons* with automatic monitor refresh-rate detection.
* **16 Atmospheres & 4 Surface Materials**: Full dark/light palette themes and *Acrylic, Mica, Velvet,* and *Glass* finishes.
* **Centered Zen Mode (`Z`) & Pitch-Corrected Speeds (`0.25× – 2.0×`)**: Natural hardware-clocked playback speeds and distraction-free full-screen mode.
* **Exact Session Persistence**: Automatically restores your active recording, queue, and exact timestamp (`mm:ss`) in the bottom mini-player across app restarts.
* **IslamicLib Connect, Audio Output Router & Wireless Cast**: Switch between Headphones, Speakers, Bluetooth, HDMI, or USB DACs inside the player, cast wirelessly, and hand off playback to Android or Web.
* **Built-In Update Checker**: One-click update check and download in *Settings → About & Updates*.

#### 2. Android Player (legacy Android app)
* **Native 5-Band Hardware Equalizer (`AudioFx`)**: Binds directly to Android's hardware `android.media.audiofx.Equalizer` on the active audio session with all 8 desktop presets and custom band sliders.
* **6-Mode Live Visualizer on Mobile**: Real-time 60fps *Spectrum, Waveform, Circular, Bars, Orb,* and *Ribbons* inside Now Playing.
* **Full-Screen Car Mode (Driving View)**: High-contrast automotive interface with oversized touch targets (`Play/Pause`, `-15s`, `+15s`, `Prev`, `Next`, `Speed`, `Repeat`) + Android Auto & Bluetooth AVRCP metadata.
* **WearOS / Smartwatch & Lock-Screen Controls**: Full media notification with artwork, +/-15s seek controls, and wrist transport support.
* **IslamicLib Connect (Phone ↔ Desktop ↔ Web)**: Seamlessly push or resume your active track, queue, and timestamp across devices.
* **Built-In APK Update Checker**: Check for new releases and download APK updates directly from *Settings → Updates, About & Credits*.

#### 3. Web Platform (`islamiclib.vercel.app`)
* **114-Surah Qur'an Reader (`/quran`)**: Uthmani script, word-by-word meanings, 10 translations, 21 Tafsirs, verse-by-verse recitation by Mishary Alafasy, memorization mode & Khatam planner.
* **Worship & Ramadan Suite (`/reminders`, `/ramadan`)**: Sunni/Hanafi prayer times, live Qibla compass, Dhikr counter, Suhoor/Iftar countdown, and Web Push / `.ics` reminders.
* **Live Release Sync (`/app`)**: Automatically displays the latest GitHub Release version, release notes, and direct `.exe`, `.msi`, and `.apk` download links.

---

### Built By
**Mohammad Shariq**  
Website: [https://shariqmohammad.vercel.app](https://shariqmohammad.vercel.app) · GitHub: [@ShariqYT](https://github.com/ShariqYT) · LinkedIn: [mohd-shariq-sheikh](https://www.linkedin.com/in/mohd-shariq-sheikh/)
