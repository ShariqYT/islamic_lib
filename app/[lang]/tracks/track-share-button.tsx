"use client";

import { ShareButton, scriptOf } from "@/app/ui/share-button";

/** Share a recording: its link (with a preview image) or a picture card with the title and first line. */
export function TrackShareButton({ track }: { track: { slug: string; title: string; transliteration: string; artist: string; language: string; firstLine: { text: string; translation?: string } | null } }) {
  const titleScript = scriptOf(track.title, track.language);
  return (
    <ShareButton request={{
      title: `${track.title} — ${track.artist}`,
      text: `Listen to ${track.title} by ${track.artist} on NasheedLibrary`,
      path: `/tracks/${track.slug}`,
      filename: `${track.slug}.png`,
      card: titleScript === "latin"
        ? { kicker: `${track.language} nasheed`, primary: track.firstLine ? { text: track.firstLine.text, script: scriptOf(track.firstLine.text, track.language) } : { text: track.title, script: "latin" }, secondary: track.firstLine?.translation ?? (track.firstLine ? undefined : track.transliteration || undefined), reference: `${track.title} · ${track.artist}`, tone: "nasheed" }
        : { kicker: `${track.language} nasheed`, primary: { text: track.title, script: titleScript }, secondary: track.transliteration || track.firstLine?.translation, reference: `${track.transliteration || track.title} · ${track.artist}`, tone: "nasheed" },
    }} />
  );
}
