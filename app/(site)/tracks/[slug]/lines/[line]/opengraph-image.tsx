import { getPublishedTrackBySlug } from "@/lib/catalog/service";
import { ogCard, ogSize, previewText } from "@/lib/og/card";

export const alt = "A line from a nasheed on IslamicLib";
export const size = ogSize;
export const contentType = "image/png";

// The long-lived CDN cache for the rendered PNG is set inside `ogCard`
// (`Cache-Control: s-maxage`), which is the supported route-segment-free way
// to keep social-crawler hits from re-rendering the card.

export default async function Image({ params }: { params: Promise<{ slug: string; line: string }> }) {
  const { slug, line: rawLine } = await params;
  const track = await getPublishedTrackBySlug(slug).catch(() => null);
  const line = track && /^\d{1,4}$/.test(rawLine) ? track.lyrics?.lines?.[Number(rawLine) - 1] : undefined;
  if (!track) return ogCard({ kicker: "IslamicLib", title: "Discover and listen to nasheeds" });
  const title = previewText(track.title) ?? previewText(track.transliteration) ?? `A ${track.language} nasheed`;
  const quote = previewText(line?.text) ?? previewText(line?.translation);
  return ogCard({
    kicker: "Nasheed lyric",
    title,
    subtitle: previewText(track.primaryArtist.name) ? `by ${track.primaryArtist.name}` : null,
    quote,
    footer: "Listen from this line",
    accent: "mint",
  });
}
