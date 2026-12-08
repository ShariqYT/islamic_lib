import { listPublishedTracks } from "@/lib/catalog/service";
import type { PlayerTrack } from "@/lib/player/types";
import { absoluteUrl, resolveSiteUrl } from "@/lib/seo/site";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/json-ld";

/** Escape the five XML entities; titles come from the database. */
function xml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * RSS 2.0 for the newest published recordings.
 *
 * Crawlers and feed readers that do not execute JavaScript still get a dated,
 * canonical list of new work, and the `<link rel="alternate" type="application/rss+xml">`
 * in the layout advertises it. Unpublished tracks never appear because the query
 * goes through the same `listPublishedTracks` the explore page uses.
 */
export async function rssXml(): Promise<string> {
  const base = resolveSiteUrl();
  const tracks: Array<PlayerTrack & { releaseDate?: Date | null }> = await listPublishedTracks(50).catch(() => []);
  const newest = tracks[0]?.releaseDate ? new Date(tracks[0].releaseDate) : new Date();
  const lastBuild = Number.isNaN(newest.getTime()) ? new Date() : newest;

  const items = tracks
    .map((track) => {
      const url = absoluteUrl(`/tracks/${encodeURIComponent(track.slug)}`);
      const released = track.releaseDate ? new Date(track.releaseDate) : lastBuild;
      const published = Number.isNaN(released.getTime()) ? lastBuild : released;
      const kind = track.recordingType === "NAAT" ? "naat" : "nasheed";
      const description = `${track.title} — a ${kind} by ${track.primaryArtist?.name ?? SITE_NAME}, available to listen on ${SITE_NAME}.`;
      return [
        "    <item>",
        `      <title>${xml(track.title)}</title>`,
        `      <link>${xml(url)}</link>`,
        `      <guid isPermaLink="true">${xml(url)}</guid>`,
        `      <pubDate>${published.toUTCString()}</pubDate>`,
        track.primaryArtist?.name ? `      <dc:creator>${xml(track.primaryArtist.name)}</dc:creator>` : null,
        `      <description>${xml(description)}</description>`,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${xml(`${SITE_NAME} — newest recordings`)}</title>`,
    `    <link>${xml(`${base}/explore`)}</link>`,
    `    <description>${xml(SITE_DESCRIPTION)}</description>`,
    "    <language>en</language>",
    `    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${xml(`${base}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
