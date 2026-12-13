# Android playback integration (in progress)

This plugin contains a Media3 `MediaSessionService` and Tauri command bridge. It is not yet registered by the app or connected to its player; the app still uses WebView audio. It is not production ready. The Rust and Kotlin code have not been compiled or exercised on Android.

Before enabling it: integrate local imported files (currently IndexedDB blobs), native player state/events and queue/notification controls, validate the actual app-data directory for downloaded audio, handle background lifecycle, notification permission and audio focus, and test on real devices across supported Android versions. Media URLs must be restricted; never pass account cookies or signed URLs to another application as credentials.
