# IslamicLib for Windows

Tauri 2 shell around the IslamicLib website: online streaming plus offline
playback of recordings saved on the device (stored by the website in the
WebView2 profile). Tauri uses the WebView2 runtime built into Windows 10/11,
so the installer is only a few MB (versus ~80 MB for an Electron app) and
the app uses far fewer resources. Full guide: [`docs/DESKTOP_AND_MOBILE_APPS.md`](../../docs/DESKTOP_AND_MOBILE_APPS.md).

**Easiest build (Windows):** install [Node.js 22 LTS](https://nodejs.org)
and [Rust](https://rustup.rs), then double-click
[`build-windows.bat`](./build-windows.bat). The installers appear in
`src-tauri\target\release\bundle\` (`nsis` setup `.exe` and `msi`).

Manual build:

```bat
set ISLAMICLIB_WEB_URL=https://your-domain
npm install
npm run build   :: NSIS .exe + MSI in src-tauri\target\release\bundle\
npm run dev     :: run the shell against a local website dev server
```

The first build compiles the Rust shell and downloads crates, so it needs
internet and a few minutes. The site address is baked in at build time from
`ISLAMICLIB_WEB_URL` (see `src/lib.rs`).
