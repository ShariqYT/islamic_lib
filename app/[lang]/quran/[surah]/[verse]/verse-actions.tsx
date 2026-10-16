"use client";

import Link from "next/link";
import { FeedbackButton } from "@/app/ui/feedback-dialog";
import { BookOpen, LoaderCircle, Pause, Play } from "lucide-react";
import { useRecitation } from "@/app/[lang]/quran/use-recitation";
import { ShareButton } from "@/app/ui/share-button";

export function VerseActions({ surah, verse, transliteration, text, translation }: { surah: number; verse: number; transliteration: string; text: string; translation: string }) {
  const recitation = useRecitation();
  const active = recitation.state.surah === surah && recitation.state.verse === verse;
  return (
    <div className="verse-card-actions">
      <button className="ui-btn ui-btn-lg" type="button" onClick={() => active ? recitation.toggle() : recitation.play(surah, verse, { single: true })}>
        {active && recitation.state.loading ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : active && recitation.state.playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        {active && recitation.state.playing ? "Pause" : "Listen"}
      </button>
      <Link className="ui-btn ui-btn-secondary ui-btn-lg" href={`/quran/${surah}#v-${verse}`}><BookOpen size={16} aria-hidden="true" /> Read in context</Link>
      <ShareButton request={{
        title: `${transliteration} ${surah}:${verse}`,
        text: `“${translation}” — Qur'an ${surah}:${verse}`,
        path: `/quran/${surah}/${verse}`,
        filename: `quran-${surah}-${verse}.png`,
        card: { kicker: "The Noble Qur'an", primary: { text, script: "quran" }, secondary: translation, reference: `${transliteration} · ${surah}:${verse}`, tone: "quran" },
      }} />
      <FeedbackButton className="ui-btn-lg" target={{ type: "verse", ref: `${surah}:${verse}`, label: `${transliteration} ${surah}:${verse}` }} />
    </div>
  );
}
