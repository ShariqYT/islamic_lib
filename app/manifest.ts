import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "@/lib/seo/json-ld";

/**
 * Web app manifest.
 *
 * Shortcuts point at routes that exist (they previously sent people to /quran
 * and /reminders through the language proxy, which is fine, but `/stations`
 * was missing from navigation and `/offline` as a start_url left a fresh
 * install on a placeholder). `start_url` is the localized home page so an
 * installed app opens on content, and `launch_handler` keeps a single window.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "IslamicLib — Devotional recordings & Qur'an",
    short_name: "IslamicLib",
    description: SITE_DESCRIPTION,
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#f5f7fc",
    theme_color: "#141b4d",
    categories: ["lifestyle", "education", "music"],
    dir: "auto",
    lang: "en",
    orientation: "portrait-primary",
    launch_handler: { client_mode: "navigate-existing" },
    prefer_related_applications: false,
    shortcuts: [
      { name: "Explore recordings", short_name: "Explore", url: "/explore", icons: [{ src: "/brand/icon-192.png?v=arch-book-1", sizes: "192x192", type: "image/png" }] },
      { name: "Read the Qur'an", short_name: "Qur'an", url: "/quran", icons: [{ src: "/brand/icon-192.png?v=arch-book-1", sizes: "192x192", type: "image/png" }] },
      { name: "Mood stations", short_name: "Stations", url: "/stations", icons: [{ src: "/brand/icon-192.png?v=arch-book-1", sizes: "192x192", type: "image/png" }] },
      { name: "Reminders & prayer times", short_name: "Reminders", url: "/reminders", icons: [{ src: "/brand/icon-192.png?v=arch-book-1", sizes: "192x192", type: "image/png" }] },
      { name: "Get the desktop & Android app", short_name: "Download", url: "/app", icons: [{ src: "/brand/icon-192.png?v=arch-book-1", sizes: "192x192", type: "image/png" }] },
    ],
    icons: [
      { src: "/brand/icon-512.png?v=arch-book-1", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.svg?v=arch-book-1", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/brand/icon-192.png?v=arch-book-1", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png?v=arch-book-1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      {
        src: "/brand/islamiclib-opengraph.png?v=midnight-1200",
        sizes: "1200x630",
        type: "image/png",
        form_factor: "wide",
        label: "IslamicLib — an indigo and mint listening space for devotional recordings",
      },
    ],
  };
}
