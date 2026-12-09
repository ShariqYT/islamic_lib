import type { Metadata } from "next";
import { performanceTierScript } from "@/lib/perf/tier";
import type { Viewport } from "next";
import { VisitorStatsTracker } from "@/app/ui/visitor-stats";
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
import { SITE_DESCRIPTION } from "@/lib/seo/json-ld";
import { resolveSiteUrl, siteLanguageAlternates } from "@/lib/seo/site";
import { JsonLd } from "@/app/ui/json-ld";
import { jsonLdGraph, organizationNode, websiteNode } from "@/lib/seo/json-ld";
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
import "../styles/website-stats.css";
import "../styles/navigation.css";
import "../styles/player.css";
import "../styles/quran.css";
import "../styles/motion.css";
import "../styles/features.css";
import "../styles/typography.css";
import "../styles/performance.css";
// Load once, after theme/component layers, for consistent direct and client navigation.
import "../styles/worship.css";

const OG_IMAGE = {
  url: "/brand/islamiclib-opengraph.png?v=islamiclib",
  width: 1200,
  height: 630,
  alt: "IslamicLib — Less noise. More soul. An indigo and mint listening space with an open arch and sound wave.",
};

const SITE_KEYWORDS = [
  "nasheed",
  "naat",
  "Islamic music",
  "devotional recordings",
  "Qur'an",
  "Quran reader",
  "Quran with translation",
  "prayer times",
  "qibla",
  "dua",
  "dhikr",
  "Ramadan",
  "Islamic app",
  "Windows nasheed player",
  "Android nasheed app",
  "offline nasheed player",
];

/**
 * Site-wide metadata.
 *
 * `alternates.languages` is static here because it cannot read the request; the
 * per-path `hreflang` set is added by `generateMetadata` below, which knows the
 * current pathname. Both use `localizedHref`, so the canonical URL, the
 * `hreflang` links, the sitemap and llms.txt can never disagree.
 */
export const metadata: Metadata = {
  metadataBase: new URL(resolveSiteUrl()),
  applicationName: "IslamicLib",
  generator: "Next.js",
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
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  category: "music",
  authors: [{ name: "Mohammad Shariq", url: "https://shariqmohammad.vercel.app" }],
  creator: "Mohammad Shariq",
  publisher: "IslamicLib",
  formatDetection: { telephone: false, address: false, email: false },
  // Search Console / Bing Webmaster tokens are configuration, not code: set the
  // env var and the meta tag appears on every page.
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION?.trim() ? { google: process.env.GOOGLE_SITE_VERIFICATION.trim() } : {}),
    other: {
      ...(process.env.BING_SITE_VERIFICATION?.trim() ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION.trim() } : {}),
      ...(process.env.YANDEX_VERIFICATION?.trim() ? { "yandex-verification": process.env.YANDEX_VERIFICATION.trim() } : {}),
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  alternates: {
    canonical: "/",
    languages: siteLanguageAlternates("/"),
    types: { "application/rss+xml": "/rss.xml", "application/rss+xml; charset=utf-8": "/rss.xml" },
  },
  appLinks: {
    web: { url: "/app", should_fallback: true },
    android: { package: "app.islamiclib.player", app_name: "IslamicLib", url: "/app" },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: locales.filter((locale) => locale !== "en").map((locale) => localeDetails[locale].ogLocale),
    siteName: "IslamicLib",
    title: "IslamicLib — Discover devotional recordings",
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "IslamicLib — Discover devotional recordings",
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  other: {
    // Read by some aggregators and by the Windows/Android installers' web view.
    "og:image:width": "1200",
    "og:image:height": "630",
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
        {/* Site-wide entity graph: every page can then reference #organization / #website by @id. */}
        <JsonLd data={jsonLdGraph([organizationNode(), websiteNode(lang)])} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <I18nProvider locale={lang} dictionary={dictionaries[lang]}>
        <AuthSessionProvider>
          <SiteHeader />
          <ServiceWorkerRegistration />
          <VisitorStatsTracker />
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
