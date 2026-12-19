## IslamicLib v2.1.0 — Official Production Release (Web, Windows Desktop & Android)

IslamicLib v2.1.0 brings more ways to personalize desktop listening, manage local recordings, and explore Qur’an and worship content.

---

### Downloads & Installers

| Platform | File / Link | Requirements |
| :-- | :-- | :-- |
| **Windows Desktop (NSIS)** | `IslamicLib-Windows-Setup.exe` | Windows 10 / 11, 64-bit |
| **Windows Desktop (MSI)** | `IslamicLib-Windows.msi` | Windows 10 / 11, 64-bit |
| **Android App (APK)** | `IslamicLib-Tauri-Android-latest.apk` | Android 8.0+; ARM64 device |
| **Web & PWA** | [islamiclib.vercel.app](https://islamiclib.vercel.app/) | Requires the updated website deployment |
| **Download Center** | [islamiclib.vercel.app/app](https://islamiclib.vercel.app/app) | Installer availability and guidance |

---

### Availability & Verification

- Website changes require deployment; desktop and Android changes require new app builds.
- The Tauri Android app has a separate application ID from the older Android app. Updating an existing Tauri installation requires the same signing key.
- Windows NSIS and MSI installers may install separately. Back up your data and verify the appropriate update path before removing an installation.
- Desktop backup sync requires an account and review of conflicts. It does not upload local audio files. Website playlists, favorites and history are separate from that backup.
- Playback effects depend on the source and device. Crossfade is paused when effects or slowdown are active; extreme slowdown can sound artificial.

---

### What's New in v2.1.0

#### Windows Desktop

- Added playback-only reverb, muffling and bass controls, presets, and pitch-preserving slowdown where supported.
- Added local audio tag and artwork editing, with an option to save an edited copy or review replacing an original with a backup.
- Added a reviewed desktop backup for portable library metadata and settings, without uploading audio files.
- Improved the guided tour, compact player, visualizer settings, Zen fullscreen behavior, and startup experience.

#### Web & Worship

- Improved discoverability, metadata, and prayer-guide content.
- Refined navigation, search, account interactions, and visual transitions.

#### Android & Release Tooling

- Improved Android release-build checks and aligned the notification plugin versions used by reminders.
- Updated the Windows installer and release preparation safeguards.

---

### Built By

**Mohammad Shariq**

Website: [https://shariqmohammad.vercel.app](https://shariqmohammad.vercel.app/) ·
GitHub: [@ShariqYT](https://github.com/ShariqYT) ·
LinkedIn: [mohd-shariq-sheikh](https://www.linkedin.com/in/mohd-shariq-sheikh/)
