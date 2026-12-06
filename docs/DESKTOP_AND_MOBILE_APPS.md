# IslamicLib website and offline audio players

The IslamicLib website remains the online product and is unchanged. The native Windows and Android applications are separate, local-only nasheed players. They do not embed the website, sign users in, stream online audio, download catalog tracks, or send local-library data to the website.

| Product | Technology | Purpose | Build artifact |
| --- | --- | --- | --- |
| IslamicLib website | Next.js / Vercel | Existing online catalog, accounts, and website features | Existing Vercel deployment |
| Windows player | Tauri 2, Rust, React/TypeScript | Browse and play audio files on the PC | NSIS `.exe` and `.msi` |
| Android player | Kotlin, Media3/ExoPlayer | Browse and play audio on the device, including background playback | Debug APK; signed release APK/AAB when configured |

## Windows installer

Prerequisites: Windows 10/11, Node.js 22+, Rust stable (rustup), and WebView2. No website URL or network account is required by the app.

From the repository root, run:

```powershell
.\apps\desktop\build-windows.bat
```

Or build manually:

```powershell
cd apps\desktop
npm ci
npm run frontend:build
npm run build
```

The installers are produced in:

- `apps/desktop/src-tauri/target/release/bundle/nsis/` (`.exe`)
- `apps/desktop/src-tauri/target/release/bundle/msi/` (`.msi`)

The first Tauri build downloads Rust crates and compiles the native app. Unsigned installers may trigger Windows SmartScreen; Authenticode signing is needed for a trusted publisher display.

## Android debug APK

Prerequisites: Android Studio (free) and Android SDK Platform 35 (Android 15), plus a JDK 17-23 the build can run on. Note: current Android Studio may bundle OpenJDK 25, which Kotlin 2.0.21 cannot parse (`IllegalArgumentException: 25.0.4.1`); the `build-apk` scripts auto-detect a compatible Temurin/Microsoft/Zulu JDK 17/21/23, or you can set `ISLAMICLIB_JDK` (or `JAVA_HOME`) to one. Install Temurin 17 from https://adoptium.net/temurin/releases/?version=17. No website URL is required.

From the repository root, run:

```powershell
.\apps\mobile\build-apk.bat
```

The script copies the debug-signed APK to `apps/mobile/IslamicLib-debug.apk`. To build manually in PowerShell:

```powershell
cd apps\mobile
.\gradlew.bat assembleDebug
```

The Gradle output is `apps/mobile/app/build/outputs/apk/debug/app-debug.apk`.

### Signed Android release

Create and protect a release keystore locally. Configure `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` in your build environment, then run:

```powershell
cd apps\mobile
.\gradlew.bat assembleRelease bundleRelease
```

Outputs:

- APK: `app/build/outputs/apk/release/`
- Google Play AAB: `app/build/outputs/bundle/release/`

Never commit the keystore, passwords, or signing environment files. Back up the keystore securely; it is needed to publish updates under the same Play listing.

## Local-only behavior and privacy

- Windows indexes only folders the user selects (plus the local Music folder when available); Android reads MediaStore after the user grants audio permission.
- Audio files and local paths stay on the device. The apps do not upload local media metadata.
- Android background playback uses Media3 and a media playback service. Windows playback is handled in the local Tauri/WebView player through the loopback media server.
- The website's online catalog/account functionality is independent. Opening the website in a browser does not add online mode to either player.

## Verification before release

The frontend TypeScript production build and earlier Android resource XML parsing passed. **Windows Tauri/Rust installer compilation and Android Gradle compilation/device testing have not been performed in this sandbox.** Before distributing, build each artifact on its target toolchain and test:

1. Install, launch, upgrade, and uninstall.
2. Grant/deny storage permissions and import local files/folders.
3. Play, pause, seek, queue, shuffle, repeat, favorite, and search local tracks.
4. Test background/lock-screen/notification/headphone controls on Android.
5. Test Windows resizing, audio formats, media keys, and behavior when files are moved or removed.
6. Confirm both players work with networking disabled and do not display website/login/online controls.

The GitHub Actions workflow `.github/workflows/native-apps.yml` can build Android and Windows artifacts on their respective runners. Android release signing is conditional on configured GitHub Actions secrets; the local debug build requires no signing key.
