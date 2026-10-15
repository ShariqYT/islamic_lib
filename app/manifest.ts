import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NasheedLibrary",
    short_name: "NasheedLibrary",
    description: "Discover and listen to nasheeds, including recordings saved on this device.",
    start_url: "/offline",
    scope: "/",
    display: "standalone",
    background_color: "#f4f1e9",
    theme_color: "#163c31",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
