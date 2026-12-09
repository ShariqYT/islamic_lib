## IslamicLib v1.2.0

This update improves playback queues, app navigation, audio opening, and the installer experience on Windows and Android.

### What's new

- Playing an individual track replaces the queue with that track; starting a collection or playlist loads its ordered tracks at the chosen position. Queue navigation and manual enqueue remain available.
- Desktop and Android navigation and player transitions are smoother, with reduced-motion support.
- Windows and Android can open supported audio files from the operating system. Android attempts to reuse existing local files and read durations for imported audio.
- Windows registers supported audio formats for Open with and Default apps without changing your defaults. NSIS is the recommended Windows download; MSI remains available.
- The apps can download updates with progress and checksum verification before handing them to the operating system's installer. System confirmation and security warnings still apply.
- Windows installer artwork has been refreshed.

### Before updating

- If your Windows installation was installed with MSI, use MSI to update it. Installing with NSIS may create a separate installation.
- Android updates require an APK signed with the same key as the installed app. Do not uninstall the existing app without backing up its data.
- Installers and audio associations should be verified on the target Windows and Android devices. Checksums detect corruption but are not a publisher signature.

**Built by Mohammad Shariq** · [GitHub](https://github.com/ShariqYT)
