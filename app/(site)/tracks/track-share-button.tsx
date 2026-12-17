"use client";

import { ShareButton, scriptOf } from "@/app/ui/share-button";

/** Share a recording link or a title-led picture card. */
export function TrackShareButton({ track }: { track: { slug: string; title: string; transliteration: string; artist: string; language: string; artworkUrl?: string | null } }) {
  // Mixed-script titles follow their first strong character rather than switching
  // the whole title to RTL merely because it contains Arabic in parentheses.
  const firstStrong = track.title.match(/[A-Za-z\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/u)?.[0] ?? "";
  const titleScript = scriptOf(firstStrong, track.language);
  return (
    <ShareButton request={{
      title: `${track.title} — ${track.artist}`,
      text: `Listen to ${track.title} by ${track.artist} on IslamicLib`,
      path: `/tracks/${encodeURIComponent(track.slug)}`,
      filename: `${track.slug}.png`,
      card: {
        layout: "recording",
        artworkUrl: track.artworkUrl ? `/api/catalog/tracks/${encodeURIComponent(track.slug)}/artwork/share` : null,
        kicker: "Recording",
        primary: { text: track.title, script: titleScript },
        secondary: track.transliteration || undefined,
        secondaryScript: track.transliteration ? scriptOf(track.transliteration, track.language) : undefined,
        reference: `${track.transliteration || track.title} · ${track.artist}`,
        tone: "nasheed",
      },
    }} />
  );
}
