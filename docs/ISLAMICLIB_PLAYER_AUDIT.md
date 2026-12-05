# IslamicLib Player — repository audit and integration baseline

Audit date: 2026-12-05. This is a source-code inspection of the checked-out repository, not a production API exercise or native-device test.

## Existing repository architecture

- **Website:** Next.js App Router (`app/`, `app/api/`), React/TypeScript, deployed through the existing Vercel configuration. `vercel.json` currently declares the maintenance cron; `next.config.ts` configures security headers and build/runtime behavior. Preserve this application and its deployment boundary.
- **Backend/data:** Next.js route handlers call server-side services backed by MongoDB/Mongoose. Track, artist, album, favorite, playlist, history, and player-state models/services already exist. Private R2 credentials are read server-side from environment variables; they are not intended for clients.
- **Authentication:** NextAuth uses JWT sessions with credentials and optional Google/GitHub providers. Existing account and library APIs use server-side permission checks. The audited app-facing APIs are browser/session oriented; no native OAuth/deep-link exchange or documented bearer-token contract was found in the inspected routes. Do not assume a desktop/Android native client can call protected endpoints with the website cookie model without an explicit secure design.
- **Catalog and audio:** `GET /api/catalog/tracks` provides validated, published catalog search. Track metadata includes title, slug, artist, album, duration, language/type, artwork, and the uploader-controlled `offlineAllowed` / `downloadAllowed` flags. Audio object keys are private. Authenticated `GET /api/catalog/tracks/{slug}/media` issues a short-lived signed R2 URL; `/offline-media` requires `offlineAllowed`; `/download` requires `downloadAllowed`. These are existing authorization rules and must remain authoritative.
- **User library:** Existing route families include `/api/library/favorites`, `/api/library/playlists`, `/api/library/history`, and `/api/library/player-state`, guarded by permissions. Playlist APIs and user playback state already persist server-side data. Listening history is implemented in the website player.
- **Website playback/offline:** `app/player/player-shell.tsx` uses HTML media and the Media Session API, requests signed stream URLs through the website API, and synchronizes eligible history/player state. `lib/player/offline-library.ts` stores authorized offline recordings in browser IndexedDB, subject to the limits in `lib/player/offline-policy.ts`; it is not yet a native managed-download subsystem.

## Existing application shells

- **Windows (`apps/desktop/`):** Tauri 2 + Rust + React/TypeScript/Vite. Current React frontend integrates the Tauri local folder scanner/picker and a token-protected loopback stream for local audio. The web preview intentionally uses demo content; this is not online-catalog integration. The Tauri app also opens the live website in a separate unprivileged online window. Frontend production build passed during this work; Windows installer/runtime, Rust compilation, codecs, and native media-control behavior have not been verified here. Current preferences/library data are not SQLite-backed.
- **Android (`apps/mobile/`):** existing Kotlin app uses MediaStore for local device audio and Media3 ExoPlayer/MediaSessionService for background playback and lock-screen/notification controls. It now has an initial external-browser PKCE sign-in handoff and encrypted Android Keystore-backed token storage; this authenticates the account but does not yet drive native catalog/playback screens. The online WebView still exists for HTTPS links. Kotlin/Gradle compilation and device testing remain unverified in this environment.
- **Build and deployment:** one-click Windows and Android debug APK scripts exist. `.github/workflows/native-apps.yml` builds the Android APK and Windows installers on their respective GitHub runners; release Android signing is conditional on configured secrets. The repository must be built on the relevant host/CI toolchains to verify platform installers.

## Important integration gap

The website, Windows player, and Android native player are presently adjacent shells, not yet the unified online/offline client in the product vision. The website already owns online catalog access, signed media URLs, account auth, favorites/playlists/history, and web offline storage. Windows currently plays local files in its React player and exposes the website separately; Android natively plays local device files and exposes the website separately. There is no verified common native API client, native account-token flow, native downloaded-content store, conflict-safe offline sync, or cross-platform playback contract in the app shells.

## Recommended next implementation sequence

1. **Complete and validate this audit** against relevant routes/services and production-compatible contracts without changing website behavior.
2. Define a versioned native-client contract reusing existing catalog/library semantics. Design native authentication first: do not copy browser JWT cookies into app storage or expose server secrets. Add only the minimum backend extension needed, with authorization tests.
3. Establish a typed shared API/playback boundary. Preserve separate platform engines: Windows local/online playback and media integration; Android Media3 service and native media controls.
4. Implement a real catalog-browsing/streaming vertical slice against authorized API responses, then favorites and playlists, before downloads and queued offline synchronization.
5. Add platform-owned persistent storage/downloads only where permissions allow. Reuse the server's per-track `offlineAllowed` and `downloadAllowed` policy; never infer authorization from UI state.
6. Build/test the Windows installer and Android APK on their host toolchains/devices. Keep any untested capability labelled unverified and maintain the current website/Vercel behavior.

## Verification limits

This audit did not call the deployed site, inspect live user data, test credentials, build Rust/Tauri, run Gradle, install either app, or exercise actual streaming. No claims about production availability or platform runtime correctness are made.