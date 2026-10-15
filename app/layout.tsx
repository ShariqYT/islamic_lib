import type { Metadata } from "next";
import type { Viewport } from "next";
import { SiteFooter } from "@/app/ui/site-footer";
import { SiteHeader } from "@/app/ui/site-header";
import { DeferredPlayerShell } from "@/app/player/deferred-player-shell";
import { ServiceWorkerRegistration } from "@/app/ui/service-worker-registration";
import { ToastViewport } from "@/app/ui/toast-viewport";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.AUTH_URL || "http://localhost:3000"),
  applicationName: "NasheedLibrary",
  title: {
    default: "NasheedLibrary — Discover and listen to nasheeds",
    template: "%s | NasheedLibrary",
  },
  description:
    "Discover reviewed nasheeds, lyrics, artists, releases, and playlists. Listen deeply and find the people and meaning behind every recording.",
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "NasheedLibrary",
    title: "NasheedLibrary — Discover and listen to nasheeds",
    description:
      "Discover reviewed nasheeds, lyrics, artists, releases, and playlists. Listen deeply and find the people and meaning behind every recording.",
    images: [{
      url: "/brand/nasheedlibrary-opengraph.png",
      width: 1200,
      height: 630,
      alt: "NasheedLibrary — a considered home for nasheeds, with an illuminated arch and flowing sound lines.",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NasheedLibrary — Discover and listen to nasheeds",
    description:
      "Discover reviewed nasheeds, lyrics, artists, releases, and playlists.",
    images: [{
      url: "/brand/nasheedlibrary-opengraph.png",
      alt: "NasheedLibrary — a considered home for nasheeds, with an illuminated arch and flowing sound lines.",
    }],
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1e9" },
    { media: "(prefers-color-scheme: dark)", color: "#111a14" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          id="theme-preference"
          dangerouslySetInnerHTML={{
            __html: `const saved=(()=>{try{return localStorage.getItem("nasheedlibrary-theme")}catch{return null}})();const theme=saved==="dark"||saved==="light"?saved:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;const syncThemeColor=()=>document.querySelectorAll('meta[name="theme-color"]').forEach((meta)=>{meta.content=theme==="dark"?"#111a14":"#f4f1e9";meta.removeAttribute("media")});syncThemeColor();document.addEventListener("DOMContentLoaded",syncThemeColor,{once:true});`,
          }}
        />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <SiteHeader />
        <ServiceWorkerRegistration />
        <div id="main-content">{children}</div>
        <SiteFooter />
        <DeferredPlayerShell />
        <ToastViewport />
        <div id="theme-transition-overlay" aria-hidden="true" />
      </body>
    </html>
  );
}
