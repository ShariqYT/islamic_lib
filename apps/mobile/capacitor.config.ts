import type { CapacitorConfig } from "@capacitor/cli";

/**
 * IslamicLib Android shell.
 *
 * The app loads the deployed IslamicLib website (online streaming, library,
 * Qur'an, reminders). Recordings the listener saves for offline listening are
 * kept by the website itself in the WebView's IndexedDB storage on the device
 * (see `lib/player/offline-library.ts` in the web app), and the site's service
 * worker serves the offline shell without a connection — so no separate
 * bundled copy of the site is needed and updates ship with the website.
 *
 * The site address is build-time configuration: set ISLAMICLIB_WEB_URL to the
 * production origin before `npx cap sync` (GitHub Actions does this from the
 * repository variable of the same name). The placeholder keeps local builds
 * compiling; replace it for anything you distribute.
 */
const webUrl = (process.env.ISLAMICLIB_WEB_URL ?? "https://islamiclib.example").replace(/\/+$/, "");
let webHost: string | undefined;
try {
  webHost = new URL(webUrl).hostname;
} catch {
  webHost = undefined;
}

const config: CapacitorConfig = {
  appId: "app.islamiclib.player",
  appName: "IslamicLib",
  webDir: "www",
  backgroundColor: "#141b4d",
  server: {
    url: webUrl,
    // Keep navigation inside the WebView on our own origin (plus its
    // subdomains, e.g. the R2 media host) instead of bouncing to a browser.
    allowNavigation: webHost ? [webHost, `*.${webHost}`] : [],
    androidScheme: "https",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
