# IslamicLib for Android

Capacitor shell around the IslamicLib website: online streaming plus offline
playback of recordings saved on the device (stored by the website in the
WebView profile). Full guide: [`docs/DESKTOP_AND_MOBILE_APPS.md`](../../docs/DESKTOP_AND_MOBILE_APPS.md).

**Easiest build (Windows):** install Node.js 22 LTS and Android Studio
(install **Android 15 / API 35** in its SDK Manager), then double-click
[`build-apk.bat`](./build-apk.bat) — it leaves `IslamicLib-debug.apk` in this
folder. macOS/Linux: [`build-apk.sh`](./build-apk.sh). No local build at all:
[PWABuilder](https://www.pwabuilder.com) can package your deployed site as an
Android APK/AAB from the browser (see the docs).

Manual build:

```bash
npm install
export ISLAMICLIB_WEB_URL=https://your-domain   # production origin baked into the app
npm run build:debug    # installable APK: android/app/build/outputs/apk/debug/app-debug.apk
npm run build:release  # signed AAB for Google Play (needs keystore env vars, see docs)
```

Requires Node.js 22+, JDK 17 and Android SDK platform 35. GitHub Actions
(workflow **Native apps**) can also build this for you — see the docs.
