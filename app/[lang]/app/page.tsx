import Link from "next/link";
import { Apple, BellRing, Download, Smartphone, Sparkles, WifiOff } from "lucide-react";
import { InstallAppButton, InstallStatusNote } from "@/app/ui/install-app";

export const metadata = {
  title: "Get the app",
  description: "Install IslamicLib on your phone, tablet or computer — offline listening, background reminders and a home-screen icon.",
  alternates: { canonical: "/app" },
};

export default function GetTheAppPage() {
  const playStoreUrl = process.env.NEXT_PUBLIC_PLAY_STORE_URL?.trim();
  const appStoreUrl = process.env.NEXT_PUBLIC_APP_STORE_URL?.trim();
  const windowsDownloadUrl = process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL?.trim();
  const androidApkUrl = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim();
  return (
    <main className="subpage page-width app-page">
      <div className="section-kicker"><span>ISLAMICLIB</span><span className="kicker-line" /> ON EVERY DEVICE</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Get the app</p>
        <h1>Your library,<br /><em>one tap away.</em></h1>
        <p className="subpage-lede">Install IslamicLib from your browser in seconds — no app store needed. It opens full screen, keeps saved recordings for offline listening and can deliver reminders in the background.</p>
        <div className="app-page-actions">
          <InstallAppButton className="ui-btn ui-btn-lg" label="Install IslamicLib" />
          {playStoreUrl ? <a className="ui-btn ui-btn-lg ui-btn-secondary" href={playStoreUrl} target="_blank" rel="noopener noreferrer"><Smartphone size={16} aria-hidden="true" /> Get it on Google Play</a> : null}
          {appStoreUrl ? <a className="ui-btn ui-btn-lg ui-btn-secondary" href={appStoreUrl} target="_blank" rel="noopener noreferrer"><Apple size={16} aria-hidden="true" /> Download on the App Store</a> : null}
        </div>
        <InstallStatusNote />
      </div>
      <section className="app-page-grid" aria-label="Why install">
        <article><span aria-hidden="true"><WifiOff size={20} /></span><h2>Listen offline</h2><p>Save permitted recordings to this device and play them without a connection.</p><Link href="/offline">Offline recordings →</Link></article>
        <article><span aria-hidden="true"><BellRing size={20} /></span><h2>Reminders that arrive</h2><p>Turn on background reminders and they reach you even when the app is closed.</p><Link href="/reminders">Set reminders →</Link></article>
        <article><span aria-hidden="true"><Sparkles size={20} /></span><h2>Full-screen calm</h2><p>No browser bars — just your stations, the Qur&apos;an and your library.</p><Link href="/stations">Start a station →</Link></article>
      </section>
      <section className="app-page-steps" aria-labelledby="app-steps-title">
        <h2 id="app-steps-title"><Download size={18} aria-hidden="true" /> How to install</h2>
        <ol>
          <li><strong>Android (Chrome)</strong> Tap <em>Install IslamicLib</em> above, or open the ⋮ menu and choose <em>Install app</em>.</li>
          <li><strong>iPhone and iPad (Safari)</strong> Tap the Share button, then <em>Add to Home Screen</em>.</li>
          <li><strong>Computer (Chrome, Edge)</strong> Click the install icon in the address bar, or use the browser menu.</li>
        </ol>
      </section>
    </main>
  );
}
