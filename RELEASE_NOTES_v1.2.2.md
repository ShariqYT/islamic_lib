## IslamicLib v1.2.2 — Official Production Release (Web, Windows Desktop & Android)

IslamicLib v1.2.2 improves Android update checks when the app needs to use the website's release metadata.

---

### Downloads & Installers

| Platform | File / Link | Requirements |
| :--- | :--- | :--- |
| **Android App (APK)** | `IslamicLib-Android-latest.apk` | Android 8.0+; verify the APK's architecture and signing key |
| **Windows Desktop (NSIS / MSI)** | `IslamicLib-Windows-Setup.exe` / `IslamicLib-Windows.msi` | Windows 10 / 11, 64-bit; available when attached to this release |
| **Web & PWA** | [islamiclib.vercel.app](https://islamiclib.vercel.app) | Updated release metadata requires deployment |
| **Download Center** | [islamiclib.vercel.app/app](https://islamiclib.vercel.app/app) | Installer availability and guidance |

---

### Availability & Verification

- The update-check fallback requires both the updated website and a new Android build. An installed app affected by this issue may need a manual update from the release page first.
- The APK must use the same signing key as the installed app for an in-place update. Back up data before changing or removing an installation.
- The Android updater requires a trusted GitHub APK URL, a valid SHA-256 digest and a bounded size, and checks the downloaded file before handing it to Android's installer.
- Update checks, installation, signing compatibility, and the fallback path still need verification on real Android devices. A checksum detects a mismatch; it does not by itself prove publisher identity.
- If Windows installers are included, MSI and NSIS may install separately. Verify the appropriate update path and existing data before removing an installation.

---

### What's New in v1.2.2

#### Android

- The updater can use verified APK metadata from the website when direct GitHub release metadata is unavailable or incomplete.
- A failed update check now reports that it could not check rather than claiming the app is up to date.

#### Web

- Release metadata includes the GitHub download URL and SHA-256 digest when available, allowing the updated Android app to validate its fallback download.

---

### Built By

**Mohammad Shariq**  
Website: [https://shariqmohammad.vercel.app](https://shariqmohammad.vercel.app) · GitHub: [@ShariqYT](https://github.com/ShariqYT) · LinkedIn: [mohd-shariq-sheikh](https://www.linkedin.com/in/mohd-shariq-sheikh/)
