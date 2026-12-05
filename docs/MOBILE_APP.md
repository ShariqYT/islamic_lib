# IslamicLib on phones

IslamicLib is a Progressive Web App (PWA): it can be installed from the browser today, and the same
site can be wrapped as a store app without a second codebase.

> **Native apps (Windows & Android) now live in this repository** — a Capacitor
> Android APK (`apps/mobile/`) and an Electron Windows installer (`apps/desktop/`),
> both built by the *Native apps* GitHub Actions workflow. See
> [DESKTOP_AND_MOBILE_APPS.md](./DESKTOP_AND_MOBILE_APPS.md). The PWA/TWA routes
> below remain valid alternatives (the TWA in particular is the lightest way
> onto Google Play).

## 1. Install from the browser (no store)

- **Android, Chrome/Edge on desktop:** the **Get the app** page (`/app`), the footer link and the mobile menu show
  an *Install* button that opens the browser's install prompt.
- **iPhone / iPad:** Safari → Share → **Add to Home Screen** (the app shows these steps). Background reminders
  (Web Push) work on iOS 16.4+ only from the Home Screen app.

The manifest (`app/manifest.ts`) provides the name, icons (including a maskable icon), theme colours and
shortcuts for Explore, Stations, Qur'an and Reminders.

## 2. Android app on Google Play (Trusted Web Activity)

A Trusted Web Activity (TWA) is a thin Android shell that opens the site full screen with Chrome's engine,
so updates ship instantly with the website.

1. Deploy the site on its final HTTPS domain.
2. Generate the Android project, either:
   - with **[PWABuilder](https://www.pwabuilder.com)** — enter the site URL → *Package for stores* → *Android*; or
   - with **Bubblewrap**: `npx @bubblewrap/cli init --manifest https://YOUR-DOMAIN/manifest.webmanifest`, then
     `npx @bubblewrap/cli build`.
3. Note the package name (for example `app.islamiclib.twa`) and the SHA-256 fingerprint of your signing key
   (`keytool -list -v -keystore android.keystore`, or Play Console → *App integrity* when Play signs the app).
4. Set these environment variables and redeploy, so `/.well-known/assetlinks.json` vouches for the app (this
   removes the browser address bar inside the app):

   ```
   ANDROID_TWA_PACKAGE_NAME=app.islamiclib.twa
   ANDROID_TWA_SHA256_FINGERPRINTS=AB:CD:...:EF   # comma-separate several keys
   NEXT_PUBLIC_PLAY_STORE_URL=https://play.google.com/store/apps/details?id=app.islamiclib.twa
   ```

5. Upload the generated `.aab` to the Play Console.

## 3. iOS app on the App Store

PWABuilder's *iOS* package produces an Xcode project that wraps the site in a WKWebView. Apple expects apps to
offer more than a website, so lean on the installed-app features (offline recordings, reminders, the Qur'an
reader) in the listing. After publishing, set `NEXT_PUBLIC_APP_STORE_URL` to show an App Store button on `/app`.

## 4. Casting

The now-playing sheet shows a **Cast** button when the browser can reach a Chromecast or other cast receiver
(Chrome's Remote Playback API) and an **AirPlay** button in Safari. Inside a TWA, casting follows Chrome's support.
