import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.AUTH_URL || "http://localhost:3000";
  return {
    rules: [{
      userAgent: "*",
      allow: ["/", "/tracks/", "/artists/", "/albums/", "/playlists/", "/creators"],
      disallow: ["/api", "/admin", "/settings", "/profile", "/library", "/history", "/notifications", "/upload", "/my-submissions", "/creator", "/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/copyright/report"],
    }],
    sitemap: `${baseUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}
