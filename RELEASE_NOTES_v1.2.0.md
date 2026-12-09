## IslamicLib v1.2.0 — Official Production Release (Web, Windows Desktop & Android)

Welcome to **IslamicLib v1.2.0**, an update to playback, audio opening and the installation experience across Windows, Android and the Web.

---

### Downloads & Installers

| Platform | File / Link | Architecture & Requirements |
| :--- | :--- | :--- |
| **Windows Desktop (Installer)** | `IslamicLib_1.2.0_x64-setup.exe` | Windows 10 / 11, 64-bit (NSIS; recommended) |
| **Windows Desktop (MSI)** | `IslamicLib_1.2.0_x64_en-US.msi` | Windows 10 / 11, 64-bit |
| **Android App (APK)** | `IslamicLib-Android-v1.2.0.apk` | Android 8.0+; verify the APK's supported architecture |
| **Web & PWA** | [islamiclib.vercel.app](https://islamiclib.vercel.app) | Current web version |
| **Download Center** | [islamiclib.vercel.app/app](https://islamiclib.vercel.app/app) | Installer availability and safety guidance |

---

### Availability & Verification

- The APK architecture depends on the build; the local Android build defaults to arm64-v8a. Verify that the signing key matches the existing installation before updating. Do not uninstall an existing app without backing up its data.
- Windows installers may show an unknown publisher warning. Checksums detect corruption but are not independent publisher signatures. Investigate unexpected or malware warnings.
- MSI and NSIS may install separately. Existing MSI users should update with MSI and verify their data before removing an installation.
- Native installer, Open with, Default apps, playback and update behavior require testing on real Windows and Android devices. Original v1.1.0 app update buttons open the browser for downloading; the operating system handles installation. Updater behavior depends on the installed build.

---

### What's New in v1.2.0

#### 1. Android Player (`apps/mobile-rn`)

- Playing a track replaces the queue with that track; playing from a collection loads its ordered queue at the selected track. Explicit enqueue and queue navigation remain available.
- Navigation and player transitions are smoother, with reduced-motion support.
- Supported audio files can be opened from a file manager. Imports attempt to reuse matching local files and read durations.
- The in-app updater downloads an APK with progress, cancellation and checksum checks before handing it to Android's installer. Android still requires user confirmation and may show security prompts.

#### 2. Windows Desktop Player (`apps/desktop`)

- Playback queues now follow the selected track or collection instead of automatically appending recommendations.
- Supported audio formats can be opened through Windows. Installers register Open with and Default apps options without changing the user's defaults.
- The NSIS setup includes custom branded welcome, preferences and finish pages; MSI retains a native wizard with coordinated artwork. Installation progress and some maintenance screens remain native.
- The in-app updater downloads a verified NSIS installer with progress and cancellation, then opens it for user confirmation. NSIS and MSI update paths should be tested separately.

#### 3. Web Platform & Downloads

- The download center recommends NSIS for Windows and offers MSI as an alternative when available. If an installer is absent, the page uses an available format or explains that the download is unavailable.
- The download page includes illustrated guidance for Windows publisher warnings, browser APK warnings and Play Protect, plus checksum-checking instructions.

#### 4. Builds & Release Tooling

- Windows and Android local builds stage versioned filenames. The Android build checks that the generated native project's version matches its Expo configuration.
- Release tooling keeps versioned installer assets and adds fixed-name compatibility copies for existing updaters. Previous release assets are removed only after the latest release passes the required-asset checks; release entries and tags remain.

---

### Built By
**Mohammad Shariq**<br>
Website: [https://shariqmohammad.vercel.app](https://shariqmohammad.vercel.app) · GitHub: [@ShariqYT](https://github.com/ShariqYT) · LinkedIn: [mohd-shariq-sheikh](https://www.linkedin.com/in/mohd-shariq-sheikh/)
