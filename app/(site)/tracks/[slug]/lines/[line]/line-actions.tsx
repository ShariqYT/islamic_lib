"use client";

import Link from "next/link";
import { ListMusic, Play } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";
import { useListenGate } from "@/app/player/listen-gate";
import { ShareButton, scriptOf } from "@/app/ui/share-button";

export function LineActions({ track, line, index, language, translationLanguage, startMs }: {
  track: PlayerTrack;
  line: { text: string; translation?: string };
  index: number;
  language: string;
  translationLanguage?: string;
  startMs: number;
}) {
  const seekToTrack = usePlayerStore((state) => state.seekToTrack);
  const guardListening = useListenGate();
  return (
    <div className="verse-card-actions">
      <button className="ui-btn ui-btn-lg" type="button" onClick={() => guardListening(() => seekToTrack(track, startMs / 1_000), { title: track.title })}><Play size={16} fill="currentColor" aria-hidden="true" /> Play from this line</button>
      <Link className="ui-btn ui-btn-secondary ui-btn-lg" href={`/tracks/${track.slug}#lyrics-title`}><ListMusic size={16} aria-hidden="true" /> All lyrics</Link>
      <ShareButton request={{
        title: `${track.title} — ${track.primaryArtist.name}`,
        text: line.translation ? `${line.text}\n${line.translation}` : line.text,
        path: `/tracks/${encodeURIComponent(track.slug)}/lines/${index}`,
        filename: `${track.slug}-line-${index}.png`,
        card: { kicker: "Nasheed lyric", primary: { text: line.text, script: scriptOf(line.text, language) }, secondary: line.translation, secondaryScript: line.translation ? scriptOf(line.translation, translationLanguage) : undefined, reference: `${track.title} · ${track.primaryArtist.name}`, tone: "nasheed" },
      }} />
    </div>
  );
}
