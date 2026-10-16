import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NasheedLibrary",
    short_name: "NasheedLibrary",
    description: "Discover and listen to nasheeds, including recordings saved on this device.",
    start_url: "/offline",
    scope: "/",
    display: "standalone",
    background_color: "#f5f7fc",
    theme_color: "#5360a8",
    id: "/",
    categories: ["music", "lifestyle", "education"],
    display_override: ["standalone", "minimal-ui"],
    shortcuts: [
      { name: "Explore nasheeds", short_name: "Explore", url: "/explore", icons: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Mood stations", short_name: "Stations", url: "/stations", icons: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Read the Qur'an", short_name: "Qur'an", url: "/quran", icons: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Reminders & prayer times", short_name: "Reminders", url: "/reminders", icons: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
    icons: [
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any" },
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
