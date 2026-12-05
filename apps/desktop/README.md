# IslamicLib for Windows

Electron shell around the IslamicLib website: online streaming plus offline
playback of recordings saved on the device (stored by the website in the
app's persistent Chromium profile). Full guide: [`docs/DESKTOP_AND_MOBILE_APPS.md`](../../docs/DESKTOP_AND_MOBILE_APPS.md).

**Easiest build (Windows):** install [Node.js 22 LTS](https://nodejs.org),
then double-click [`build-windows.bat`](./build-windows.bat). The installer
(`IslamicLib-0.1.0-setup.exe`) appears in `release\`.

Manual build:

```bat
set ISLAMICLIB_WEB_URL=https://your-domain
npm install
npm run build:win        :: NSIS setup .exe in release\
npm run build:portable   :: single-file portable .exe in release\
npm start                :: run the shell against the live site
```

Only Node.js is required — no Rust or Visual Studio. The first build
downloads Electron from GitHub, so it needs internet and a few minutes.
