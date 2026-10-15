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
    icons: [
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any" },
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
