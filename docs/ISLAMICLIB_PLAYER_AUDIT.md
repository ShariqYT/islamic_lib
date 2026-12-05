# IslamicLib Offline Player — repository audit

Audit date: 2026-12-05. This is a source inspection, not a production installer or device test.

## Product boundary

The repository contains the existing IslamicLib website and two separate native offline audio players. The user's product direction is to keep the website as-is and make the installed apps offline-only. The native players must not show the website, access its online catalog, authenticate website accounts, stream remote audio, or upload a user's local library.

## Existing website (unchanged)

- Next.js App Router, React/TypeScript, deployed through the repository's existing Vercel configuration.
- Server routes and services use MongoDB/Mongoose and private Cloudflare R2 storage.
- The website has its own authentication, catalog, signed stream/download URLs, favorites, playlists, history, and web offline storage.
- Those services remain website functionality; the offline players do not call them.

## Windows offline player

- Tauri 2 + Rust + React/TypeScript/Vite under `apps/desktop/`.
- Rust provides local directory selection/scanning, metadata extraction, and a token-protected loopback audio server. The React player uses these interfaces in Tauri; browser preview data is labelled demo and does not emit audio.
- Local library/preferences currently use the WebView profile rather than SQLite. Windows/Tauri compilation and runtime playback have not been verified in this environment.

## Android offline player

- Kotlin + Media3/ExoPlayer under `apps/mobile/`.
- MediaStore supplies device audio; a MediaSessionService provides background/notification/lock-screen playback.
- Android Gradle compilation and device behavior have not been verified in this environment.

## Removed from the offline-player scope

Native OAuth/token endpoints, app account sign-in, online catalog/playback, the Android website WebView, and the Tauri remote website window are not part of the requested offline-only app. The website itself is preserved and remains independently deployed.

## Build verification still required

Run the Windows Tauri installer build on Windows with Rust/Node/WebView2, and run the Android Gradle build with JDK 17 + SDK 35. Test actual local audio playback, seeking, supported codecs, permission flows, background Android controls, and behavior when local files are moved or removed before distributing installers.
