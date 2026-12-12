"use client";

import Link from "next/link";
import { BookOpenText, Check, Copy, HandHeart, Pause, Play, Share2, BookOpenText as ContextIcon } from "lucide-react";
import { useState } from "react";
import type { DailySelection, VersePassage } from "@/lib/quran/data";
import { localDateKey } from "@/lib/quran/meta";
import { useHydrated } from "@/app/ui/use-hydrated";
import { showToast } from "@/app/ui/toast-viewport";
import { useRecitation } from "@/app/(site)/quran/use-recitation";

/** Picks today's entry using the visitor's own calendar date (the server sends the days around UTC today). */
export function useTodaysSelection(selections: DailySelection[]) {
  const hydrated = useHydrated();
  if (!selections.length) return null;
  const fallback = selections[Math.min(1, selections.length - 1)];
  if (!hydrated) return fallback;
  const today = localDateKey(new Date());
  return selections.find((selection) => selection.dateKey === today) ?? fallback;
}

function passageText(passage: VersePassage) {
  return {
    arabic: passage.verses.map((verse) => verse.text).join(" ۝ "),
    translation: passage.verses.map((verse) => verse.translation).join(" "),
  };
}

async function sharePassage(passage: VersePassage, kind: string) {
  const { arabic, translation } = passageText(passage);
  const url = `${window.location.origin}/quran/${passage.surah.id}#v-${passage.from}`;
  const text = `${arabic}\n\n“${translation}”\n— Qur'an ${passage.label} (${passage.surah.transliteration})`;
  try {
    if (navigator.share) { await navigator.share({ title: `${kind} · Qur'an ${passage.label}`, text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    showToast("Copied to share", "success", { description: `Qur'an ${passage.label}` });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    showToast("Couldn't share right now", "error");
  }
}

export function PassageBlock({ passage, kind, theme, compact = false }: { passage: VersePassage; kind: "verse" | "dua"; theme?: string; compact?: boolean }) {
  const recitation = useRecitation();
  const [copied, setCopied] = useState(false);
  const { arabic, translation } = passageText(passage);
  const reciting = recitation.state.surah === passage.surah.id && recitation.state.verse !== null && recitation.state.verse >= passage.from && recitation.state.verse <= passage.to;
  const label = kind === "verse" ? "Verse of the day" : "Du'a of the day";

  function listen() {
    if (reciting) { recitation.toggle(); return; }
    // Recite the whole passage, then stop.
    recitation.play(passage.surah.id, passage.from, { single: passage.from === passage.to });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${arabic}\n\n“${translation}”\n— Qur'an ${passage.label}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      showToast("Couldn't copy the text", "error");
    }
  }

  return (
    <article className={`daily-passage${compact ? " daily-passage-compact" : ""}`} data-kind={kind}>
      <header className="daily-passage-head">
        <span className="daily-passage-kicker">{kind === "verse" ? <ContextIcon size={14} aria-hidden="true" /> : <HandHeart size={14} aria-hidden="true" />} {label}</span>
        {theme ? <span className="daily-passage-theme">{theme}</span> : null}
      </header>
      <p className="daily-passage-arabic quran-text" lang="ar" dir="rtl">{arabic}</p>
      <p className="daily-passage-translation" lang="en" dir="ltr">“{translation}”</p>
      <footer className="daily-passage-foot">
        <Link className="daily-passage-ref" href={`/quran/${passage.surah.id}#v-${passage.from}`}>
          <BookOpenText size={14} aria-hidden="true" /> {passage.surah.transliteration} · {passage.label}
        </Link>
        <div className="daily-passage-actions">
          <button className="ui-icon-btn" type="button" onClick={listen} aria-label={reciting && recitation.state.playing ? "Pause recitation" : `Listen to ${passage.label}`} title={reciting && recitation.state.playing ? "Pause" : "Listen"}>
            {reciting && recitation.state.playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
          </button>
          <button className="ui-icon-btn" type="button" onClick={() => void copy()} aria-label={`Copy ${passage.label}`} title="Copy">
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          </button>
          <button className="ui-icon-btn" type="button" onClick={() => void sharePassage(passage, label)} aria-label={`Share ${passage.label}`} title="Share">
            <Share2 size={15} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </article>
  );
}

export function DailyVerseCard({ selections, showDua = false }: { selections: DailySelection[]; showDua?: boolean }) {
  const today = useTodaysSelection(selections);
  if (!today) return null;
  return (
    <div className={`daily-passages${showDua ? " daily-passages-pair" : ""}`}>
      <PassageBlock passage={today.verse} kind="verse" />
      {showDua ? <PassageBlock passage={today.dua} kind="dua" theme={today.dua.theme} /> : null}
    </div>
  );
}
