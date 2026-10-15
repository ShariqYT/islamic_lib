"use client";

import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";

type Line = { startMs: number; text: string; transliteration?: string; translation?: string };

export function SyncedLyrics({ track, lines }: { track: PlayerTrack; lines: Line[] }) {
  const queue = usePlayerStore((state) => state.queue);
  const currentIndex = usePlayerStore((state) => state.currentIndex);
  const positionSeconds = usePlayerStore((state) => state.positionSeconds);
  const seekToTrack = usePlayerStore((state) => state.seekToTrack);
  const isCurrent = queue[currentIndex]?.id === track.id;
  let activeIndex = -1;
  if (isCurrent) {
    for (let index = 0; index < lines.length; index += 1) {
      if (lines[index].startMs <= positionSeconds * 1_000) activeIndex = index;
      else break;
    }
  }
  return (
    <ol className="synced-lyrics" aria-label="Synchronized lyrics">
      {lines.map((line, index) => <li key={`${line.startMs}-${index}`} className={activeIndex === index ? "lyric-active" : undefined} aria-current={activeIndex === index ? "time" : undefined}>
        <button type="button" onClick={() => seekToTrack(track, line.startMs / 1_000)} aria-label={`Play from ${Math.floor(line.startMs / 60_000)}:${String(Math.floor(line.startMs / 1_000) % 60).padStart(2, "0")}`}>
          <span className="lyric-time">{Math.floor(line.startMs / 60_000)}:{String(Math.floor(line.startMs / 1_000) % 60).padStart(2, "0")}</span>
          <span><span className="lyric-text" dir="auto">{line.text}</span>{line.transliteration && <small>{line.transliteration}</small>}{line.translation && <small>{line.translation}</small>}</span>
        </button>
      </li>)}
    </ol>
  );
}
