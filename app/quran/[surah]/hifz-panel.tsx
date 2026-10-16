"use client";

import { useState } from "react";
import { Brain, EyeOff, Play, Square } from "lucide-react";
import type { HifzPlan, HifzSession } from "@/app/quran/use-recitation";

const verseRepeatOptions = [1, 3, 5, 10, 0];
const rangeRepeatOptions = [1, 2, 3, 0];
const repeatLabel = (count: number) => count === 0 ? "∞" : `${count}×`;

/** Memorisation controls: a verse range, repeats per verse and per passage, and hide-the-text practice. */
export function HifzPanel({ totalVerses, initialStart, session, hideArabic, onHideArabic, onStart, onStop }: {
  totalVerses: number;
  initialStart: number;
  session: HifzSession | null;
  hideArabic: boolean;
  onHideArabic: (hide: boolean) => void;
  onStart: (plan: HifzPlan) => void;
  onStop: () => void;
}) {
  const [start, setStart] = useState(String(initialStart));
  const [end, setEnd] = useState(String(Math.min(totalVerses, initialStart + 2)));
  const [verseRepeats, setVerseRepeats] = useState(3);
  const [rangeRepeats, setRangeRepeats] = useState(2);
  const from = Math.max(1, Math.min(totalVerses, Number(start) || 1));
  const to = Math.max(from, Math.min(totalVerses, Number(end) || from));

  return (
    <section className="hifz-panel" aria-labelledby="hifz-title">
      <header>
        <span className="hifz-icon" aria-hidden="true"><Brain size={18} /></span>
        <div><h2 id="hifz-title">Memorise</h2><p>Listen to each verse several times, then the whole passage. Hide the text to test yourself.</p></div>
      </header>
      <div className="hifz-grid">
        <div className="ui-field">
          <span className="ui-label">Verses</span>
          <div className="hifz-range">
            <label className="visually-hidden" htmlFor="hifz-start">From verse</label>
            <input id="hifz-start" className="ui-input" type="number" inputMode="numeric" min={1} max={totalVerses} value={start} onChange={(event) => setStart(event.target.value)} />
            <span aria-hidden="true">to</span>
            <label className="visually-hidden" htmlFor="hifz-end">To verse</label>
            <input id="hifz-end" className="ui-input" type="number" inputMode="numeric" min={1} max={totalVerses} value={end} onChange={(event) => setEnd(event.target.value)} />
          </div>
        </div>
        <div className="ui-field">
          <span className="ui-label" id="hifz-verse-repeats">Repeat each verse</span>
          <div className="hifz-segments" role="radiogroup" aria-labelledby="hifz-verse-repeats">
            {verseRepeatOptions.map((count) => <button key={count} type="button" role="radio" aria-checked={verseRepeats === count} onClick={() => setVerseRepeats(count)} aria-label={count === 0 ? "Until stopped" : `${count} times`}>{repeatLabel(count)}</button>)}
          </div>
        </div>
        <div className="ui-field">
          <span className="ui-label" id="hifz-range-repeats">Repeat the passage</span>
          <div className="hifz-segments" role="radiogroup" aria-labelledby="hifz-range-repeats">
            {rangeRepeatOptions.map((count) => <button key={count} type="button" role="radio" aria-checked={rangeRepeats === count} onClick={() => setRangeRepeats(count)} aria-label={count === 0 ? "Until stopped" : `${count} times`}>{repeatLabel(count)}</button>)}
          </div>
        </div>
      </div>
      <div className="hifz-actions">
        <button className="ui-switch-row" type="button" role="switch" aria-checked={hideArabic} onClick={() => onHideArabic(!hideArabic)}>
          <span className="ui-switch" aria-hidden="true" data-checked={hideArabic ? "true" : undefined}><span className="ui-switch-thumb" /></span>
          <EyeOff size={15} aria-hidden="true" /> Hide the Arabic until I tap it
        </button>
        {session
          ? <button className="ui-btn ui-btn-secondary" type="button" onClick={onStop}><Square size={14} aria-hidden="true" /> Stop session</button>
          : <button className="ui-btn" type="button" onClick={() => onStart({ start: from, end: to, verseRepeats, rangeRepeats })}><Play size={15} aria-hidden="true" /> Start memorising {from === to ? `verse ${from}` : `verses ${from}–${to}`}</button>}
      </div>
      {session ? <p className="hifz-status" aria-live="polite">Verse repeat {session.verseRound}{session.verseRepeats ? ` of ${session.verseRepeats}` : ""} · passage round {session.rangeRound}{session.rangeRepeats ? ` of ${session.rangeRepeats}` : ""}</p> : null}
    </section>
  );
}
