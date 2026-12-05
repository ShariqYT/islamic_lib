# IslamicLib Player — proposed application architecture

Status: design baseline for implementation; not a claim that the integrations below exist yet. This plan preserves the existing Next.js/Vercel website and server-side secrets.

## 1. Boundaries

- **Product direction confirmed by the user:** the player itself must render the catalog, search, library, and playback screens. Do not make the deployed website page the primary player UI. Reuse the website backend and existing IslamicLib account; retain an optional website handoff only for features that are not yet implemented natively, and remove that fallback once native parity exists.
- Keep the existing Next.js website and its MongoDB/R2 service as the source of truth for online catalog, account policy, and user-owned online data.
- Keep platform app shells separate: Windows remains Tauri 2 + Rust + React; Android remains Kotlin + Media3. Do not try to use one HTML audio engine for both platforms.
- Introduce a small versioned native API contract at the website backend boundary and shared client-safe TypeScript schema/types. Do not share server-only Mongoose or storage code with clients.
- Use local persistence per platform: SQLite for the Windows player's indexed local library/queue/preferences; Android app-private database/files for native playback/download state. Do not upload local media metadata or paths by default.

## 2. Native authentication

Current website APIs authenticate through the NextAuth session. Reusing web cookies across a native shell is not a sound cross-platform contract. Do not place a website password, R2 credential, or server secret in either app.

The backend now has an initial first-party authorization-code + PKCE exchange at `/api/native/authorize`, `/api/native/token`, and `/api/native/revoke`. It uses the existing signed-in website session to authorize the code, fixes the client ID and custom-scheme redirect URI, consumes one-time codes after S256 verifier validation, stores only SHA-256 hashes of opaque access/refresh tokens, rotates refresh tokens, and limits bearer access to catalog/account/library permissions. `requirePermission` accepts these bearer tokens while retaining website-session auth for browser clients. Unit coverage currently verifies PKCE/token primitives; a real Mongo-backed flow and native-client integration are still unverified.

Remaining before this is release-ready: wire random state + PKCE into both native clients; open the website's existing login in the system browser; register and verify the custom URI/App Link on each platform; validate returned state; store refresh credentials using Android Keystore and Windows Credential Manager/DPAPI; add token refresh/logout; and add end-to-end security tests (code replay, wrong verifier, redirect tampering, session-version revocation, concurrent refresh). The installed apps must never receive a website password or server secret.

## 3. API contract surface

Version client-facing APIs and keep existing website routes backwards compatible. Candidate resources, mapping to current services:

- Public catalog: existing validated `GET /api/catalog/tracks` plus existing album/artist/catalog pages; expose stable typed DTOs and cursor/page semantics.
- Stream authorization: authenticated request by track ID/slug; resolve publication and account policy server-side, return a short-lived URL and expiry with `Cache-Control: no-store`. Never return object keys or long-lived storage credentials.
- Authorized offline save: only for tracks where `offlineAllowed` is true, with explicit byte size/content type and a short-lived source URL or server-mediated ranged download contract. Enforce size/quota on device and revalidate authorization at download start. A permanent user-visible file export is separately governed by `downloadAllowed`.
- Favorites, playlists, listening history, and playback state: reuse current library services; add bearer auth without changing web-session auth; validate every owner and track server-side. Use idempotency/revision values for offline writes and conflict handling.
- Artwork/lyrics: reuse current published artwork/lyrics endpoints and policy; do not fabricate missing content.

Every response must be typed, bounded, timeout-aware, and safe to cache only when public. Errors should provide stable machine codes plus human-readable text.

## 4. Playback interfaces

Define a frontend-facing typed transport contract for queue/state/control operations, with adapters per platform. Keep catalog/repository logic independent of the engine.

- **Windows:** native local audio currently streams files from a token-protected loopback server to WebView audio. Verify codecs, seeking/range handling, app shutdown and audio lifecycle on Windows before extending. Evaluate a native engine only if Windows media controls/background requirements cannot be satisfied reliably. Keep loopback binding on loopback only, random per-launch secret, restricted paths/extensions, and minimum Tauri capabilities.
- **Android:** Media3/ExoPlayer and MediaSessionService remain authoritative for both local and authorized online sources. Add a typed command/state bridge to the existing UI; preserve audio focus and foreground-service behavior. Do not duplicate playback in a WebView.
- Queue tracks by canonical server ID plus a source descriptor (`online`, `offline-copy`, or `local-uri`); never serialize private filesystem paths into user cloud state. Reconcile removed local items and expired stream authorization explicitly.

## 5. Offline and sync rules

- Keep browser IndexedDB web-offline behavior independent until a deliberate migration is designed.
- Native downloads use app-private, atomic temporary-to-final file writes, checksums/size limits, pause/resume where supported, and persistent download state. Resume only with server support and renewed authorization.
- Enforce the distinction: `offlineAllowed` authorizes app-managed offline listening; `downloadAllowed` authorizes user-visible file download/export. Do not show either action when the corresponding server field is false.
- Store sync mutations in an idempotent outbox with operation ID, entity revision, retry/backoff, and conflict/error state. A network error must not delete local-only data. Keep online user playlists distinct from local playlists until sync is explicitly requested.

## 6. Delivery gates

1. Sign off on auth threat model and API DTOs before protected client integration.
2. Implement and test one public catalog query and authorized stream playback end-to-end on each platform.
3. Add favorites/playlists/history with existing service rules and integration tests.
4. Implement native offline storage with policy tests and interrupted-download recovery.
5. Add sync only after idempotency/revision behavior is tested.
6. Run website regression/build, Windows Tauri build and device playback tests, and Android Gradle build plus device/media-control tests. Report every unrun check as unverified.

This is not a statement that those gates have passed or that the final app is ready to distribute.