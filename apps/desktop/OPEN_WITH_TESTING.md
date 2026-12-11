# Testing Open with (Windows and Android)

These features require newly built and installed native apps; the web preview and an old installation do not register file handlers. Neither app changes the system's default player automatically.

## Windows

1. Build and install the desktop MSI or NSIS installer. Check **Settings → Apps → Default apps** for IslamicLib, and check Explorer's **Open with → Choose another app** list for an MP3. Verify that the existing default player has not changed.
2. Open the MP3 with IslamicLib on a cold launch, then open another supported audio file while IslamicLib is already running. Verify the window comes forward and plays it. Repeat with a path containing spaces and non-English characters. Windows may take time to refresh its app lists; test after signing out and back in if necessary.
3. Restart the app and check that the opened recording remains in the library. Try a missing or unsupported file and verify it is not treated as audio.
4. Press Ctrl+R, Ctrl+Shift+R and F5 while playing, including while a text field is focused. Playback and the app should not reload. Check ordinary app shortcuts still work.
5. Test both installer formats and uninstall/reinstall. Windows chooses which applications to list, and existing file defaults are managed in Windows settings. Playback also depends on the codecs available in the Windows WebView.

## Android

1. After backing up any manual native Android edits, regenerate the native project with `npx expo prebuild --platform android --no-install` from `apps/mobile-rn`, then build and install the new APK.
2. In a file manager, open an audio file with IslamicLib while the app is closed, and again while it is running. Check playback and that the copied file appears in the library after restart.
3. Try multiple file managers/content providers and a file with a non-Latin name. Some providers may not grant read access or expose a usable file; the app should report a copy failure rather than silently claiming success. Importing a file makes a private copy and uses device storage.
4. Test an unsupported or corrupt audio file and available codecs on the actual device. Android's chooser depends on the sending app's MIME type; generic or incorrectly labelled files may not offer IslamicLib. Share/send intents and video playback are not supported.

These are manual release checks, not a statement that Windows installers or Android devices have been tested in this environment.
