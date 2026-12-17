# Android playback and connectivity

The installed Android app uses a Media3 foreground playback service. Its media session supports Android media controls and Bluetooth audio through Android's normal audio routing, with audio focus and noisy-output handling. The Cast picker uses Google's default Cast receiver for HTTPS media; a receiver must be able to reach the media URL, and signed links can expire. Device-private audio files are not directly accessible to a Cast receiver. Android's system output switcher is available on Android 14 and later; on earlier versions use the system media controls. Picture-in-picture is available where supported.

**Android Auto is not implemented yet.** The current service is a `MediaSessionService`, not the `MediaLibraryService` and browsable catalog required for Android Auto. A media session or Bluetooth playback alone is not Android Auto integration. CarPlay is Apple's iOS platform, not an Android feature; Android Auto is the corresponding phone-connected Android experience. Android Automotive OS is a separate target and is not configured here.

## Device verification before release

The web preview cannot verify these Android APIs. Build the signed APK using `apps/mobile/build-android-release.bat` and test on real hardware:

1. Start a device recording. Lock the phone, use notification and headset play/pause/next, then disconnect headphones and confirm playback pauses.
2. Pair Bluetooth headphones or a car and verify output and media controls. Check the Android 14+ output picker; on an older phone use the system media output control.
3. Play an HTTPS recording and select a Google Cast receiver on the same network. Test play, pause, seeking, disconnection and returning to the phone. Test an expired link and a private local file: neither should be represented as guaranteed Cast-compatible.
4. Sign out while a catalog recording is playing and confirm that playback stops. Restart the app after closing playback and confirm an old queue is not restored.
5. Install on a device without Google Play services and confirm local playback remains usable. Test interruption and resumption with a phone call or another audio app.

Cast behavior depends on the receiver, network, authorization and format. A successful build or a browser preview is not proof that a receiver or car integration works.
