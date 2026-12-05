import type { Metadata } from "next";
import { performanceTierScript } from "@/lib/perf/tier";
import type { Viewport } from "next";
import { SiteFooter } from "@/app/ui/site-footer";
import { SiteHeader } from "@/app/ui/site-header";
import { DeferredPlayerShell } from "@/app/player/deferred-player-shell";
import { AuthSessionProvider } from "@/app/ui/auth-session-provider";
import { ServiceWorkerRegistration } from "@/app/ui/service-worker-registration";
import { ToastViewport } from "@/app/ui/toast-viewport";
import { ConfirmDialogHost } from "@/app/ui/confirm-dialog";
import { ListenGateHost } from "@/app/player/listen-gate";
import { ReminderScheduler } from "@/app/[lang]/reminders/reminder-scheduler";
import { MotionEngine } from "@/app/ui/motion/motion-engine";
import { PerformanceChooser } from "@/app/ui/performance-chooser";
import { notFound } from "next/navigation";
import { I18nProvider } from "@/app/ui/i18n";
import { isLocale, localeDetails, locales } from "@/lib/i18n/locales";
import { dictionaries } from "@/lib/i18n/dictionaries";
// Self-hosted variable fonts: Inter for Latin/Cyrillic/Greek UI text, Noto Naskh Arabic for Arabic,
// Noto Nastaliq Urdu for Urdu, Noto Sans Bengali/Devanagari for Bengali and Hindi, Amiri Quran for Qur'anic text.
import "@fontsource-variable/inter/opsz.css";
import "@fontsource-variable/inter/opsz-italic.css";
import "@fontsource-variable/noto-naskh-arabic/index.css";
import "@fontsource-variable/noto-nastaliq-urdu/index.css";
import "@fontsource-variable/noto-sans-bengali/index.css";
import "@fontsource-variable/noto-sans-devanagari/index.css";
import "@fontsource/amiri-quran/arabic-400.css";
import "../globals.css";
import "../redesign.css";
import "../experience.css";
import "../styles/ui-kit.css";
import "../styles/tracks.css";
import "../styles/account.css";
import "../styles/discovery.css";
import "../styles/collections.css";
import "../styles/admin.css";
import "../styles/navigation.css";
import "../styles/player.css";
import "../styles/quran.css";
import "../styles/motion.css";
import "../styles/features.css";
import "../styles/typography.css";
import "../styles/performance.css";
// Load once, after theme/component layers, for consistent direct and client navigation.
import "../styles/worship.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.AUTH_URL || "http://localhost:3000"),
  applicationName: "IslamicLib",
  icons: {
    icon: [
      { url: "/brand/icon-512.png?v=islamiclib", type: "image/png", sizes: "512x512" },
      { url: "/icon.svg?v=islamiclib", type: "image/svg+xml", sizes: "512x512" },
      { url: "/brand/icon-192.png?v=islamiclib", type: "image/png", sizes: "192x192" },
    ],
    shortcut: [{ url: "/brand/icon-512.png?v=islamiclib", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  title: {
    default: "IslamicLib — Discover devotional recordings",
    template: "%s | IslamicLib",
  },
  description:
    "Discover reviewed Islamic devotional recordings, lyrics, artists, releases, and playlists. Find the people and meaning behind every recording.",
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "IslamicLib",
    title: "IslamicLib — Discover devotional recordings",
    description:
      "Discover reviewed Islamic devotional recordings, lyrics, artists, releases, and playlists. Find the people and meaning behind every recording.",
    images: [{
      url: "/brand/islamiclib-opengraph.png?v=islamiclib",
      width: 1200,
      height: 630,
      alt: "IslamicLib — Less noise. More soul. An indigo and mint listening space with an open arch and sound wave.",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "IslamicLib — Discover devotional recordings",
    description:
      "Discover reviewed Islamic devotional recordings, lyrics, artists, releases, and playlists.",
    images: [{
      url: "/brand/islamiclib-opengraph.png?v=islamiclib",
      alt: "IslamicLib — Less noise. More soul. An indigo and mint listening space with an open arch and sound wave.",
    }],
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fc" },
    { media: "(prefers-color-scheme: dark)", color: "#10141f" },
  ],
};

/**
 * Prerender only the locales whose strings have been reviewed (en, ur, ar). The remaining
 * locales stay fully functional — Next.js renders them on demand at request time, so the
 * build generates far fewer static pages without dropping any language.
 */
export function generateStaticParams() {
  return locales.filter((lang) => localeDetails[lang].reviewed).map((lang) => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={lang} dir={localeDetails[lang].dir} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          id="theme-preference"
          dangerouslySetInnerHTML={{
            __html: `const saved=(()=>{try{const key="islamiclib-theme";const current=localStorage.getItem(key);if(current!==null)return current;const legacy=localStorage.getItem("nasheedlibrary-theme");if(legacy!==null){localStorage.setItem(key,legacy);localStorage.removeItem("nasheedlibrary-theme")}return legacy}catch{return null}})();const theme=saved==="dark"||saved==="light"?saved:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;const syncThemeColor=()=>document.querySelectorAll('meta[name="theme-color"]').forEach((meta)=>{meta.content=theme==="dark"?"#10141f":"#f5f7fc";meta.removeAttribute("media")});syncThemeColor();document.addEventListener("DOMContentLoaded",syncThemeColor,{once:true});`,
          }}
        />
        <script id="performance-tier" dangerouslySetInnerHTML={{ __html: performanceTierScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <I18nProvider locale={lang} dictionary={dictionaries[lang]}>
        <AuthSessionProvider>
          <SiteHeader />
          <ServiceWorkerRegistration />
          <div id="main-content">{children}</div>
          <SiteFooter />
          <DeferredPlayerShell />
          <ListenGateHost />
          <ReminderScheduler />
          <MotionEngine />
          <PerformanceChooser />
        </AuthSessionProvider>
        <ToastViewport />
        <ConfirmDialogHost />
        </I18nProvider>
        <div id="theme-transition-overlay" aria-hidden="true" />
      </body>
    </html>
  );
}
