import type { Metadata } from "next";
import { ReleaseMarkdown } from "@/app/ui/release-markdown";
import Link from "next/link";
import Image from "next/image";
import {
  Apple,
  BellRing,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  Globe,
  MonitorDown,
  Package,
  Smartphone,
  Sparkles,
  ShieldAlert,
  WifiOff,
} from "lucide-react";
import { InstallAppButton, InstallStatusNote } from "@/app/ui/install-app";
import { DownloadButton } from "@/app/ui/download-button";
import {
  formatBytes,
  getLatestReleaseCached,
  GITHUB_RELEASES_PAGE,
} from "@/lib/releases";
import {
  resolveDownload,
  selectWindowsFormat,
} from "@/lib/releases/download-availability";
import { JsonLd } from "@/app/ui/json-ld";
import { breadcrumbNode, jsonLdGraph, webApplicationNode } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/app",
    locale: isLocale(lang) ? lang : undefined,
    title: "Get the app — Windows Desktop & Android",
    description: "Download IslamicLib for Windows Desktop (.exe / .msi) and Android (.apk) — 5-band Equalizer, live Visualizer, offline listening, Qur'an reader and worship tools.",
  });
}

export default async function GetTheAppPage() {
  const release = await getLatestReleaseCached();
  const playStoreUrl = process.env.NEXT_PUBLIC_PLAY_STORE_URL?.trim();
  const appStoreUrl = process.env.NEXT_PUBLIC_APP_STORE_URL?.trim();

  // Prefer NSIS when present; an MSI-only release must use the MSI route and label.
  const privateRepo = release.unavailable === "private-repo";
  const exeAvailable = resolveDownload({ kind: "windows", privateRepo, assetPresent: Boolean(release.windowsExe), url: release.windowsExe?.url });
  const msiAvailable = resolveDownload({ kind: "windows", privateRepo, assetPresent: Boolean(release.windowsMsi), url: release.windowsMsi?.url });
  const windowsFormat = selectWindowsFormat(exeAvailable.enabled, msiAvailable.enabled);
  const windows = resolveDownload({
    kind: "windows",
    privateRepo,
    assetPresent: Boolean(windowsFormat === "msi" ? release.windowsMsi : release.windowsExe),
    url:
      windowsFormat === "msi"
        ? release.windowsMsi?.url
        : release.windowsExe?.url,
  });
  const windowsAlternative =
    windowsFormat === "msi"
      ? resolveDownload({
          kind: "windows",
          privateRepo,
          assetPresent: Boolean(release.windowsExe),
          url: release.windowsExe?.url,
        })
      : resolveDownload({
          kind: "windows",
          privateRepo,
          assetPresent: Boolean(release.windowsMsi),
          url: release.windowsMsi?.url,
        });
  const android = resolveDownload({
    kind: "android",
    privateRepo,
    assetPresent: Boolean(release.androidApk),
    url: release.androidApk?.url,
  });
  const recommendedWindowsLabel =
    windowsFormat === "msi" ? "Download for Windows (.msi)" : "Download for Windows (.exe)";
  const windowsFileName =
    windowsFormat === "msi"
      ? release.windowsMsi?.name
      : release.windowsExe?.name;
  const windowsSize =
    windowsFormat === "msi"
      ? release.windowsMsi?.sizeBytes
      : release.windowsExe?.sizeBytes;
  const publishedDate = release.publishedAt
    ? new Date(release.publishedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          webApplicationNode(),
          breadcrumbNode([
            { name: "Home", path: "/" },
            { name: "Get the app", path: "/app" },
          ]),
        ])}
      />

    <main className="subpage page-width app-page">
      <div className="section-kicker">
        <span>ISLAMICLIB</span>
        <span className="kicker-line" /> ON EVERY DEVICE · {release.tagName.toUpperCase()}
      </div>
      <div className="subpage-heading">
        <p className="eyebrow">
          <span className="eyebrow-dot" /> Get the app · Latest release {release.tagName}
        </p>
        <h1>
          Your library,
          <br />
          <em>one tap away.</em>
        </h1>
        <p className="subpage-lede">
          Download the native Windows Desktop player or Android app — or install IslamicLib directly from your browser. Every new GitHub release automatically updates the installers below.
        </p>
        <p className="app-safety-link"><ShieldAlert size={16} aria-hidden="true" /> Download warnings can appear on Windows and Android. <a href="#download-safety">Read the safety guide before installing</a>.</p>
        <div className="app-page-actions">
          {windows.enabled ? (
            // Same tab, verified first: the button checks that the asset really
            // exists, then starts a normal browser download on our own origin.
            <DownloadButton
              className="ui-btn ui-btn-lg"
              platform={windowsFormat === "msi" ? "windows-msi" : "windows-exe"}
              label={`${recommendedWindowsLabel} (${release.tagName})`}
              fileName={windowsFileName}
            />
          ) : (
            <button
              type="button"
              className="ui-btn ui-btn-lg"
              disabled
              aria-disabled="true"
              title={windows.reason ?? "Download unavailable"}
            >
              <MonitorDown size={16} aria-hidden="true" /> Windows download unavailable
            </button>
          )}
          {android.enabled ? (
            <DownloadButton
              className="ui-btn ui-btn-lg ui-btn-secondary"
              platform="android-apk"
              label={`Download Android APK (${release.tagName})`}
              fileName={release.androidApk?.name}
            />
          ) : (
            <button
              type="button"
              className="ui-btn ui-btn-lg ui-btn-secondary"
              disabled
              aria-disabled="true"
              title={android.reason ?? "Download unavailable"}
            >
              <Smartphone size={16} aria-hidden="true" /> Android download unavailable
            </button>
          )}
          <InstallAppButton className="ui-btn ui-btn-lg ui-btn-secondary" label="Install Web App" />
          {playStoreUrl ? (
            <a
              className="ui-btn ui-btn-lg ui-btn-secondary"
              href={playStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Smartphone size={16} aria-hidden="true" /> Get it on Google Play
            </a>
          ) : null}
          {appStoreUrl ? (
            <a
              className="ui-btn ui-btn-lg ui-btn-secondary"
              href={appStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Apple size={16} aria-hidden="true" /> Download on the App Store
            </a>
          ) : null}
        </div>
        {(!windows.enabled || !android.enabled) && (
          <div className="app-download-alerts" role="status" aria-live="polite">
            {!windows.enabled && windows.reason ? (
              <p className="app-download-alert">
                <ExternalLink size={14} aria-hidden="true" /> {windows.reason}
              </p>
            ) : null}
            {!android.enabled && android.reason ? (
              <p className="app-download-alert">
                <ExternalLink size={14} aria-hidden="true" /> {android.reason}
              </p>
            ) : null}
          </div>
        )}
        <InstallStatusNote />
      </div>

      {/* ---------- Latest GitHub Release Section ---------- */}
      <section className="app-release-section" aria-labelledby="release-section-title">
        <div className="app-release-header">
          <div>
            <span className="app-release-badge">
              <Package size={13} aria-hidden="true" /> OFFICIAL RELEASE · {release.tagName}
              {publishedDate ? ` · ${publishedDate}` : ""}
            </span>
            <h2 id="release-section-title">{release.name}</h2>
            <p className="app-release-sub">
              Synced automatically from GitHub Releases. Both apps include built-in update checking in Settings.
            </p>
          </div>
          <a
            className="ui-btn ui-btn-secondary"
            href={release.htmlUrl || GITHUB_RELEASES_PAGE}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on GitHub Releases <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>

        <div className="app-release-cards">
          {/* Windows Desktop Card */}
          <article className="app-release-card">
            <div className="app-release-card-top">
              <span className="app-release-icon" aria-hidden="true">
                <MonitorDown size={22} />
              </span>
              <div>
                <h3>IslamicLib for Windows</h3>
                <small>
                  Windows 10 &amp; 11 (64-bit) · Version {release.version}
                  {release.windowsExe?.sizeBytes
                    ? ` · ${formatBytes(release.windowsExe.sizeBytes)}`
                    : release.windowsMsi?.sizeBytes
                      ? ` · ${formatBytes(release.windowsMsi.sizeBytes)}`
                      : ""}
                </small>
              </div>
            </div>
            <ul className="app-release-features">
              <li><CheckCircle2 size={14} aria-hidden="true" /> Local folder scanner + full online catalog streaming</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> 5-band Equalizer (8 presets) &amp; 6-mode 60–360fps Visualizer</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> Zen mode, synced lyrics, offline downloads, Qur&apos;an &amp; Worship</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> Built-in one-click update checker in Settings</li>
            </ul>
            <div className="app-release-card-actions">
              {windows.enabled ? (
                <DownloadButton
                  platform={windowsFormat === "msi" ? "windows-msi" : "windows-exe"}
                  label={`${
                    windowsFormat === "msi"
                      ? "Download MSI installer (alternative)"
                      : "Download NSIS setup (recommended)"
                  }${windowsSize ? ` · ${formatBytes(windowsSize)}` : ""}`}
                  fileName={windowsFileName}
                />
              ) : (
                <button type="button" className="ui-btn" disabled aria-disabled="true" title={windows.reason ?? undefined}>
                  <Download size={15} aria-hidden="true" /> Windows installer unavailable
                </button>
              )}
              {windowsAlternative.enabled ? (
                <DownloadButton
                  className="ui-btn ui-btn-secondary"
                  platform={windowsFormat === "msi" ? "windows-exe" : "windows-msi"}
                  fileName={
                    windowsFormat === "msi" ? release.windowsExe?.name : release.windowsMsi?.name
                  }
                  label={`${
                    windowsFormat === "msi"
                      ? "Also available: NSIS setup (.exe"
                      : "Also available: MSI package (.msi"
                  }${
                    windowsFormat === "msi"
                      ? release.windowsExe?.sizeBytes
                        ? ` · ${formatBytes(release.windowsExe.sizeBytes)}`
                        : ""
                      : release.windowsMsi?.sizeBytes
                        ? ` · ${formatBytes(release.windowsMsi.sizeBytes)}`
                        : ""
                  })`}
                />
              ) : null}
            </div>
          </article>

          {/* Android App Card */}
          <article className="app-release-card">
            <div className="app-release-card-top">
              <span className="app-release-icon" aria-hidden="true">
                <Smartphone size={22} />
              </span>
              <div>
                <h3>IslamicLib Player for Android</h3>
                <small>
                  Android 8.0+ (ARM64 / x86_64) · Version {release.version}
                  {release.androidApk?.sizeBytes
                    ? ` · ${formatBytes(release.androidApk.sizeBytes)}`
                    : ""}
                </small>
              </div>
            </div>
            <ul className="app-release-features">
              <li><CheckCircle2 size={14} aria-hidden="true" /> Sustained background playback &amp; lock-screen media controls</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> Native 5-band hardware Equalizer &amp; 6-mode live Visualizer</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> Timed synced lyrics, offline downloads, Qur&apos;an &amp; Worship</li>
              <li><CheckCircle2 size={14} aria-hidden="true" /> Built-in one-click update checker in Settings</li>
            </ul>
            <div className="app-release-card-actions">
              {android.enabled ? (
                <DownloadButton
                  platform="android-apk"
                  label={`Download Android APK (.apk${
                    release.androidApk?.sizeBytes ? ` · ${formatBytes(release.androidApk.sizeBytes)}` : ""
                  })`}
                  fileName={release.androidApk?.name}
                />
              ) : (
                <button type="button" className="ui-btn" disabled aria-disabled="true" title={android.reason ?? undefined}>
                  <Download size={15} aria-hidden="true" /> Android APK unavailable
                </button>
              )}
            </div>
          </article>
        </div>

        {release.notes ? (
          <div className="app-release-notes">
            <strong className="app-release-notes-label">Release notes ({release.tagName})</strong>
            <ReleaseMarkdown notes={release.notes} />
          </div>
        ) : null}
      </section>

      <section id="download-safety" className="app-safety" aria-labelledby="download-safety-title">
        <div className="app-safety-intro">
          <span className="app-release-badge"><ShieldAlert size={14} aria-hidden="true" /> DOWNLOAD SAFETY</span>
          <h2 id="download-safety-title">What to expect before you install</h2>
          <p>Windows and Android may warn about downloads outside an app store. A warning alone does not prove a file is malicious, but it is not proof that it is safe either. We cannot guarantee any download is 100% safe.</p>
          <p><strong>Start with the official source:</strong> use the download buttons above or the <a href={GITHUB_RELEASES_PAGE} target="_blank" rel="noopener noreferrer">IslamicLib GitHub releases page <ExternalLink size={13} aria-hidden="true" /></a>. Check the release and filename before opening a file. If the source or warning is unexpected, cancel and investigate.</p>
        </div>
        <div className="app-safety-cards">
          <article>
            <h3><MonitorDown size={18} aria-hidden="true" /> Windows: publisher and SmartScreen warnings</h3>
            <figure><Image unoptimized src="/images/download-guide/windows-warning.svg" alt="Illustrative example of a Windows unknown publisher warning" width="720" height="360" loading="lazy" /><figcaption>Illustration only; your Windows dialog may look different.</figcaption></figure>
            <ol>
              <li>The current direct Windows installers may be unsigned. Windows can therefore show <strong>Unknown Publisher</strong> or a SmartScreen reputation warning. These are different checks; neither verifies the developer for an unsigned installer.</li>
              <li>Download the installer from the official release and compare its filename and version with the release page. Scan it with your security software before opening it.</li>
              <li>Read any Windows warning carefully. If it reports malware, the source is unexpected, or you are unsure, <strong>do not run the file</strong>. Only proceed if you have verified the download and accept the risk; Windows may still require confirmation.</li>
              <li>For an existing MSI installation, use the MSI update. NSIS and MSI may install separately; keep your data and existing installation until you verify the update.</li>
            </ol>
          </article>
          <article>
            <h3><Smartphone size={18} aria-hidden="true" /> Android: browser, installation and Play Protect</h3>
            <figure><Image unoptimized src="/images/download-guide/android-warning.svg" alt="Illustrative example of an Android browser warning about an APK" width="720" height="360" loading="lazy" /><figcaption>Illustration only; wording and options vary by browser and device.</figcaption></figure>
            <ol>
              <li>Your browser may warn that an APK could be harmful. Check the official source, version and filename; cancel if you are uncertain.</li>
              <li>Opening an APK may require Android&apos;s <strong>Install unknown apps</strong> permission for the browser or file manager. Grant it only to a source you trust, then turn it off again after installation if you no longer need it.</li>
              <li>Google Play Protect is a separate security check. If it flags or blocks the file, stop and investigate; <strong>do not disable Play Protect</strong> to bypass a warning.</li>
              <li>Updates require the same signing key as the installed app. If an update is rejected, do not uninstall the existing app without first backing up data.</li>
            </ol>
          </article>
        </div>
        <div className="app-safety-verify">
          <h3>Optional: compare a SHA-256 checksum</h3>
          <p>On Windows, run <code>Get-FileHash -Algorithm SHA256 &quot;C:\path\to\your\download&quot;</code> in PowerShell, replacing the path with the downloaded file. Compare its hash to the <code>sha256:</code> digest for that exact asset in the <a href="https://api.github.com/repos/ShariqYT/islamic_lib/releases/latest" target="_blank" rel="noopener noreferrer">latest GitHub release metadata <ExternalLink size={13} aria-hidden="true" /></a>. You can compare an Android APK on a computer the same way.</p>
          <p>A matching checksum checks that the file matches the release metadata; it is <strong>not an independent signature or a guarantee of safety</strong>. If a digest is missing or does not match, do not install. The browser-based web app remains an alternative that does not require an EXE or APK.</p>
        </div>
      </section>

      <section className="app-page-grid" aria-label="Why install">
        <article>
          <span aria-hidden="true">
            <WifiOff size={20} />
          </span>
          <h2>Listen offline</h2>
          <p>
            Save permitted recordings to this device and play them without a connection.
          </p>
          <Link href="/offline">Offline recordings →</Link>
        </article>
        <article>
          <span aria-hidden="true">
            <BellRing size={20} />
          </span>
          <h2>Reminders that arrive</h2>
          <p>
            Turn on background reminders and they reach you even when the app is closed.
          </p>
          <Link href="/reminders">Set reminders →</Link>
        </article>
        <article>
          <span aria-hidden="true">
            <Sparkles size={20} />
          </span>
          <h2>Full-screen calm</h2>
          <p>
            No browser bars — just your stations, the Qur&apos;an and your library.
          </p>
          <Link href="/stations">Start a station →</Link>
        </article>
      </section>

      <section className="app-page-steps" aria-labelledby="app-steps-title">
        <h2 id="app-steps-title">
          <Download size={18} aria-hidden="true" /> How to install &amp; update
        </h2>
        <ol>
          <li>
            <strong>Windows Desktop (.exe / .msi)</strong> Download the Windows installer above and run it. Check for updates anytime in <em>Settings → About &amp; credits</em>.
          </li>
          <li>
            <strong>Android APK (.apk)</strong> Download the <em>Android APK</em> above and open it to install directly. Check for new releases anytime in <em>Settings → About &amp; Credits</em>.
          </li>
          <li>
            <strong>iPhone and iPad (Safari)</strong> Tap the Share button, then <em>Add to Home Screen</em>.
          </li>
          <li>
            <strong>Web App (Chrome, Edge)</strong> Click <em>Install Web App</em> above or the install icon in the address bar.
          </li>
        </ol>
      </section>

      <section className="app-page-steps" style={{ marginTop: 18 }} aria-label="Builder credit">
        <h2>
          <Code2 size={18} aria-hidden="true" /> Built by Mohammad Shariq
        </h2>
        <p style={{ margin: "0 0 12px", color: "var(--muted)", fontSize: 14, lineHeight: 1.55 }}>
          Designed and engineered by <strong>Mohammad Shariq</strong> across Web, Windows Desktop (Tauri + Rust + React) and Android (React Native + Expo + Kotlin).
        </p>
        <div className="app-page-actions" style={{ marginTop: 8 }}>
          <a
            className="ui-btn ui-btn-secondary"
            href="https://shariqmohammad.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Globe size={15} aria-hidden="true" /> shariqmohammad.vercel.app
          </a>
          <a
            className="ui-btn ui-btn-secondary"
            href="https://github.com/ShariqYT"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Code2 size={15} aria-hidden="true" /> github.com/ShariqYT
          </a>
          <a
            className="ui-btn ui-btn-secondary"
            href="https://www.linkedin.com/in/mohd-shariq-sheikh/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={15} aria-hidden="true" /> LinkedIn · mohd-shariq-sheikh
          </a>
        </div>
      </section>
    </main>
    </>
  );
}
