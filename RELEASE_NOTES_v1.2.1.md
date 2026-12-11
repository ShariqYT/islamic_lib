## IslamicLib v1.2.1 — Official Production Release (Web, Windows Desktop & Android)

IslamicLib v1.2.1 improves player presentation, sharing, catalog details, and listening insights across the website and apps.

---

### Downloads & Installers

| Platform | File / Link | Requirements |
| :--- | :--- | :--- |
| **Windows Desktop (Installer)** | `IslamicLib-Windows-Setup.exe` | Windows 10 / 11, 64-bit (NSIS) |
| **Windows Desktop (MSI)** | `IslamicLib-Windows.msi` | Windows 10 / 11, 64-bit |
| **Android App (APK)** | `IslamicLib-Android-latest.apk` | Android 8.0+; verify the APK's supported architecture and signing key |
| **Web & PWA** | [islamiclib.vercel.app](https://islamiclib.vercel.app) | Current deployed website |
| **Download Center** | [islamiclib.vercel.app/app](https://islamiclib.vercel.app/app) | Installer availability and guidance |

---

### Availability & Verification

- The website changes require deployment; the desktop and Android changes require new app builds.
- The Android release build defaults to arm64-v8a. Confirm its architecture and that its signing key matches the installed app before updating. Back up data before changing or removing an installation.
- Windows NSIS and MSI packages may install separately. Existing MSI users should verify the MSI update path and their data before removing an installation.
- Artwork backgrounds, share cards, playback, installer behavior, and updates still need verification with real streams and on Windows and Android devices. If artwork is unavailable, player themes remain the fallback.
- Web equalizer availability depends on browser support and the audio source; playback falls back when the equalizer cannot safely be used.

---

### What's New in v1.2.1

#### Android

- The mini-player and Now Playing show available recording artwork and use it for their backgrounds.
- About & Updates includes a summary of changes in the build alongside published release notes.

#### Windows Desktop

- The player bar, Now Playing, and Zen mode use available artwork for their backgrounds.
- Insights uses stored activity for recent recordings and library exploration instead of generating new listening-time estimates. Older saved data may still include estimates.
- About & Updates includes a build-change summary alongside published release notes.

#### Web

- Added an opt-in five-band equalizer, and improved artwork-colored player surfaces and the flow of lyric highlighting and playback progress.
- Improved lyric sharing and redesigned recording share cards to include available artwork.
- Artist and album pages use complete catalog totals and paginated lists; public catalog statistics follow visibility rules. Queue feedback reflects recordings actually added.
- Updated the About page, statistics presentation, notification and submission refresh behavior, and creator bulk-notification emails.
- Removed automatic Google lyric translation; supplied lyrics and translations remain available where provided.

#### Release Tooling

- Local builds now stage installers using the default release filenames. The local publisher checks build-version markers before publishing.

---

### Built By

**Mohammad Shariq**  
Website: [https://shariqmohammad.vercel.app](https://shariqmohammad.vercel.app) · GitHub: [@ShariqYT](https://github.com/ShariqYT) · LinkedIn: [mohd-shariq-sheikh](https://www.linkedin.com/in/mohd-shariq-sheikh/)
