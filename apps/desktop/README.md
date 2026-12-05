# IslamicLib Player for Windows

A proper **offline nasheed media player** (Tauri 2 + WebView2, installer only
a few MB), not just a website wrapper:

- Opens instantly to the player — no internet needed.
- Scans your **Music folder** (and any folders you add) into a local library
  with each file's title, artist, album and length read from its tags.
- Full controls: play/pause, seek, volume, shuffle, repeat, sleep timer,
  search, playlist — plus Windows media-overlay / media-key support.
- **Online Library** button opens the IslamicLib website in a separate
  window (streaming, sign-in, Qur'an, website-saved offline recordings).
  That WebView is created only when requested to avoid idle RAM use; it has
  no access to the app's native commands. Closing the player exits the app
  and closes any Online Library window too.

Supported files: MP3, WAV, OGG/Opus, FLAC, M4A, AAC (WMA files are listed
but WebView2 usually cannot decode them). Full guide:
[`docs/DESKTOP_AND_MOBILE_APPS.md`](../../docs/DESKTOP_AND_MOBILE_APPS.md).

**Build (Windows):** install [Node.js 22 LTS](https://nodejs.org) and
[Rust](https://rustup.rs), then double-click [`build-windows.bat`](./build-windows.bat)
(or set `ISLAMICLIB_WEB_URL` to your domain first). Installers appear in
`src-tauri\target\release\bundle\`. Manual: `npm install && npm run build`;
quick test without installing: `npm start` (uses `ISLAMICLIB_WEB_URL` or the
placeholder for the Online Library window).
