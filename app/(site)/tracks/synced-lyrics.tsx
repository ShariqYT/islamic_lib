"use client";

import { useState } from "react";
import { useI18n } from "@/app/ui/i18n";
import { Share2 } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import { ShareCardDialog, type ShareRequest } from "@/app/ui/share-card-dialog";
import { scriptOf } from "@/app/ui/share-button";
import type { PlayerTrack } from "@/lib/player/types";
import { useListenGate } from "@/app/player/listen-gate";
import { languageTag } from "@/lib/i18n/language";

type Line = { startMs: number; text: string; transliteration?: string; translation?: string };

export function SyncedLyrics({ track, lines, language, translationLanguage, shareable = false }: { track: PlayerTrack; lines: Line[]; language?: string; translationLanguage?: string; shareable?: boolean }) {
  const [shareRequest, setShareRequest] = useState<ShareRequest | null>(null);
  const { t } = useI18n();
  function share(line: Line, index: number) {
    setShareRequest({
      title: `${track.title} — ${track.primaryArtist.name}`,
      text: line.translation ? `${line.text}\n${line.translation}` : line.text,
      path: `/tracks/${encodeURIComponent(track.slug)}/lines/${index + 1}`,
      filename: `${track.slug}-line-${index + 1}.png`,
      card: { kicker: "Nasheed lyric", primary: { text: line.text, script: scriptOf(line.text, language) }, secondary: line.translation, secondaryScript: line.translation ? scriptOf(line.translation, translationLanguage) : undefined, reference: `${track.title} · ${track.primaryArtist.name}`, tone: "nasheed" },
    });
  }
  const lang = languageTag(language);
  const translationLang = languageTag(translationLanguage);
  const queue = usePlayerStore((state) => state.queue);
  const currentIndex = usePlayerStore((state) => state.currentIndex);
  const positionSeconds = usePlayerStore((state) => state.positionSeconds);
  const seekToTrack = usePlayerStore((state) => state.seekToTrack);
  const guardListening = useListenGate();
  const isCurrent = queue[currentIndex]?.id === track.id;
  let activeIndex = -1;
  if (isCurrent) {
    for (let index = 0; index < lines.length; index += 1) {
      if (lines[index].startMs <= positionSeconds * 1_000) activeIndex = index;
      else break;
    }
  }
  return (
    <>
    <ol className="synced-lyrics" aria-label="Synchronized lyrics" data-shareable={shareable ? "true" : undefined}>
      {lines.map((line, index) => <li key={`${line.startMs}-${index}`} className={activeIndex === index ? "lyric-active" : undefined} aria-current={activeIndex === index ? "time" : undefined}>
        <button className="lyric-play" type="button" onClick={() => guardListening(() => seekToTrack(track, line.startMs / 1_000), { title: track.title })} aria-label={`Play from ${Math.floor(line.startMs / 60_000)}:${String(Math.floor(line.startMs / 1_000) % 60).padStart(2, "0")}`}>
          <span className="lyric-time">{Math.floor(line.startMs / 60_000)}:{String(Math.floor(line.startMs / 1_000) % 60).padStart(2, "0")}</span>
          <span><span className="lyric-text" dir="auto" lang={lang}>{line.text}</span>{line.transliteration && <small lang={lang ? `${lang}-Latn` : undefined}>{line.transliteration}</small>}{line.translation && <small dir="auto" lang={translationLang}>{line.translation}</small>}</span>
        </button>
        {shareable ? <button className="lyric-share" type="button" onClick={() => share(line, index)} aria-label={`${t.track.shareLine}: “${line.text}”`} title={t.track.shareLine}><Share2 size={14} aria-hidden="true" /></button> : null}
      </li>)}
    </ol>
    {shareable ? <ShareCardDialog request={shareRequest} onClose={() => setShareRequest(null)} /> : null}
    </>
  );
}
