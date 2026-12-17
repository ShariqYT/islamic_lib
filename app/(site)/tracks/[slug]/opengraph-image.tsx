import { getPublishedTrackForOg } from "@/lib/catalog/service";
import { createPrivateAudioReadUrl } from "@/lib/storage/r2";
import { instrumentationDetails, isInstrumentation } from "@/lib/catalog/sound";
import { ogCard, ogSize, previewText } from "@/lib/og/card";

export const alt = "A nasheed on IslamicLib";
export const size = ogSize;
export const contentType = "image/png";

// The long-lived CDN cache for the rendered PNG is set inside `ogCard`
// (`Cache-Control: s-maxage`), which is the supported route-segment-free way
// to keep social-crawler hits from re-rendering the card.

async function artworkDataUrl(artworkObjectKey: string | null) {
  try {
    if (!artworkObjectKey) return null;
    const url = await createPrivateAudioReadUrl(artworkObjectKey, 120);
    const response = await fetch(url, { signal: AbortSignal.timeout(3_000) });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") ?? "image/jpeg";
    if (!/^image\/(jpeg|png|webp)$/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublishedTrackForOg(slug).catch(() => null);
  if (!data) return ogCard({ kicker: "IslamicLib", title: "Discover and listen to nasheeds", subtitle: "Reviewed recordings, lyrics and translations.", cacheControl: "no-store" });
  const { track, artworkObjectKey } = data;
  const title = previewText(track.title) ?? previewText(track.transliteration) ?? `A ${track.language} nasheed`;
  const artist = previewText(track.primaryArtist.name);
  const sound = isInstrumentation(track.instrumentation) ? instrumentationDetails[track.instrumentation].label : null;
  const firstLine = track.lyrics?.lines?.[0];
  const quote = previewText(firstLine?.translation);
  return ogCard({
    kicker: [track.language, "nasheed", sound].filter(Boolean).join(" · "),
    title,
    subtitle: artist ? `by ${artist}` : null,
    quote,
    footer: track.lyrics ? "Listen with synced lyrics" : "Listen now",
    accent: "mint",
    artwork: await artworkDataUrl(artworkObjectKey),
  });
}
