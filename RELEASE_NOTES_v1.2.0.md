## IslamicLib v1.2.0

This update improves playback queues, navigation, audio opening and Windows setup across the desktop and Android apps.

### Downloads

| Platform | Installer |
| --- | --- |
| Windows — recommended | `IslamicLib_1.2.0_x64-setup.exe` (NSIS) |
| Windows — alternative | `IslamicLib_1.2.0_x64_en-US.msi` |
| Android | `IslamicLib-Android-v1.2.0.apk` |

Older app versions that expect unversioned files must update manually using this release. The APK architecture depends on the build; the local build defaults to arm64-v8a. Download only from the official release or the [download page](https://islamiclib.vercel.app/app).

### What's new

- Starting an individual track replaces the queue with that track; starting a collection or playlist loads its ordered tracks at the chosen position. Queue navigation and manual enqueue remain available.
- Desktop and Android navigation and player transitions are smoother, with reduced-motion support.
- Windows and Android can open supported audio files from the operating system. Android attempts to reuse matching local files and read durations for imported audio.
- Windows registers supported audio formats for Open with and Default apps without changing your defaults.
- The Windows NSIS setup has branded custom welcome, preferences and finish pages. MSI keeps a native wizard with coordinated artwork. Installation progress and some maintenance screens remain native.
- The apps can download updates with progress and checksum verification before handing them to the operating system's installer. System confirmation and security warnings still apply.
- The download page explains possible Windows, browser and Play Protect warnings and how to check release metadata.

### Before updating

- If your Windows installation used MSI, use MSI to update it. Installing with NSIS may create a separate installation; verify your data before removing an existing installation.
- Android updates require an APK signed with the same key as the installed app. Do not uninstall the existing app without backing up its data.
- Windows installers may show an unknown publisher warning. A checksum detects corruption but is not an independent publisher signature. Download warnings are not proof that a file is safe; investigate unexpected or malware warnings.
- Test the actual installers, audio associations and updates on the target Windows and Android devices. Compatibility and security behavior can vary by device.

**Built by Mohammad Shariq** · [GitHub](https://github.com/ShariqYT)
