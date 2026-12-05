# IslamicLib for Windows

Tauri 2 shell around the IslamicLib website: online streaming plus offline
playback of recordings saved on the device (stored by the website in the
WebView2 profile). Full guide: [`docs/DESKTOP_AND_MOBILE_APPS.md`](../../docs/DESKTOP_AND_MOBILE_APPS.md).

```bash
npm install
set ISLAMICLIB_WEB_URL=https://your-domain     # PowerShell: $env:ISLAMICLIB_WEB_URL="…"
npm run build   # NSIS .exe + MSI in src-tauri/target/release/bundle/
npm run dev     # run the shell against a local website dev server
```

Requires Node.js 22+, Rust stable, and a Windows machine for the Windows
installers (or use the GitHub Actions **Native apps** workflow, which builds
on a `windows-latest` runner).
