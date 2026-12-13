# Android playback integration

This plugin is registered by the Tauri app and routes Quran audio, catalog streams and downloaded recordings to Media3 `MediaSessionService` on Android. Imported IndexedDB recordings still use WebView audio. If the bridge cannot initialize or start, the app falls back to WebView playback; this does not provide native background playback.

This integration is **not production ready**: the Rust and Kotlin code have not been compiled or exercised on Android. Verify app-private download paths, Android lifecycle, notification permissions, foreground service behavior, system controls and audio focus on devices. Queue advancement currently depends on the WebView receiving playback events; it is not a service-owned native queue. Restoring playback state after activity/process recreation, native playback of imported recordings, artwork in media notifications and casting are not implemented.

Media sources are restricted to the Quran CDN, standard Cloudflare R2 hosts and app-private downloads. Account cookies are not passed to the Android player.

The Android media service includes a sleep timer controlled from the expanded player. It is a best-effort in-process timer, can be delayed by device sleep, and is lost if the service is destroyed; it is not available for WebView fallback playback. Native build and lifecycle behavior have not been verified.

The expanded player can request the Android device's audio-effects panel for the current native audio session. Some devices have no compatible panel, and this is not the desktop equalizer; imported WebView audio does not use this path. Session routing and compatibility remain unverified on devices.
