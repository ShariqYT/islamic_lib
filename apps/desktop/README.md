# IslamicLib Offline Player for Windows

A local-first Tauri 2 desktop player built with Rust, React, TypeScript, and Vite. It scans folders selected by the user, reads local audio tags and plays local files. It also offers an online catalog and optional account features that require a network connection.

## Features

- Choose and scan local music folders; the default Music folder is scanned on startup.
- Read supported audio metadata and lyrics from local files.
- Play local files through the token-protected loopback media server, with seek/range support.
- Queue, shuffle, repeat, favorites, playlists, themes, and playback controls.
- Browser preview can play files you explicitly select and show supported embedded artwork for that session. Files are read locally in the browser, not uploaded; the installed app uses its native library scanner. Reselect preview files after reloading.

## Run and build

Prerequisites: Windows 10/11, Node.js 22+, Rust stable, and WebView2.

```powershell
cd apps/desktop
npm ci
npm run frontend:build
npm run build
```

Or from the repository root, run `apps\desktop\build-windows.bat`. The MSI installer is written below `apps/desktop/src-tauri/target/release/bundle/msi/`.

## Limitations

The native Windows installer, codec coverage, media-key behavior, and local playback have not been verified in this sandbox. Library indexing and preferences are currently persisted in the WebView profile rather than SQLite. Website access is separate and remains available in the browser; it is not part of this player.
