# IslamicLib Offline Player — architecture

## Product boundary

The online IslamicLib website remains its own product. The Windows and Android apps are offline-only local media players. They do not embed website pages, sign into website accounts, query online APIs, stream remote catalog audio, or upload local library information.

## Windows

- Tauri 2 + Rust + React/TypeScript/Vite.
- Rust owns directory picking/scanning, local metadata reads, and a token-protected loopback media server with range support.
- The bundled React player owns navigation, local-library presentation, queue, player controls, themes, favorites, and local preferences.
- The browser preview is demo-only and must not be presented as real playback.

## Android

- Kotlin + Media3/ExoPlayer + MediaSessionService.
- MediaStore provides on-device audio; user-granted Android media permissions scope access.
- The playback service owns actual audio, audio focus, and lock-screen/notification controls.
- The UI remains native and does not include an online WebView or account sign-in.

## Privacy and acceptance checks

- Do not request network permissions for the offline Android app or make network requests from either native player.
- Do not upload local file names, metadata, or paths.
- Validate local path boundaries, file types, error states, missing files, and permission revocation.
- Test on Windows and physical Android devices; report unsupported codecs accurately.
- Preserve the website's existing code/deployment and its online services independently.
