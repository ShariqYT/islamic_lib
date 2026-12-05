# IslamicLib Offline Player for Windows

A local-first Tauri 2 desktop player built with Rust, React, TypeScript, and Vite. The player is intentionally **offline-only**: it scans folders selected by the user, reads local audio tags, and plays files from this computer. It does not embed or open the IslamicLib website, contact an online catalog, or require an account or network connection.

## Features

- Choose and scan local music folders; the default Music folder is scanned on startup.
- Read supported audio metadata and lyrics from local files.
- Play local files through the token-protected loopback media server, with seek/range support.
- Queue, shuffle, repeat, favorites, playlists, themes, and playback controls.
- Browser preview uses clearly labelled demo data and does not produce audio; local playback requires the Tauri app.

## Run and build

Prerequisites: Windows 10/11, Node.js 22+, Rust stable, and WebView2.

```powershell
cd apps/desktop
npm ci
npm run frontend:build
npm run build
```

Or from the repository root, run `apps\desktop\build-windows.bat`. The NSIS `.exe` and MSI are written below `apps/desktop/src-tauri/target/release/bundle/`.

## Limitations

The native Windows installer, codec coverage, media-key behavior, and local playback have not been verified in this sandbox. Library indexing and preferences are currently persisted in the WebView profile rather than SQLite. Website access is separate and remains available in the browser; it is not part of this player.
