"use client";
import { RadioGroup, RadioItem } from "@/app/ui/radio-group";
import { Switch } from "@/app/ui/toggle";


import { useState } from "react";
import { useI18n } from "@/app/ui/i18n";
import { Brain, EyeOff, Play, Square } from "lucide-react";
import type { HifzPlan, HifzSession } from "@/app/(site)/quran/use-recitation";

const verseRepeatOptions = [1, 3, 5, 10, 0];
const rangeRepeatOptions = [1, 2, 3, 0];
const repeatLabel = (count: number) => count === 0 ? "Until stopped" : `${count} ${count === 1 ? "time" : "times"}`;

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
  const { t } = useI18n();
  const h = t.hifz;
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
        <div><h2 id="hifz-title">{h.title}</h2><p>{h.body}</p></div>
      </header>
      <div className="hifz-grid">
        <div className="ui-field">
          <span className="ui-label">{h.verses}</span>
          <div className="hifz-range">
            <label className="visually-hidden" htmlFor="hifz-start">From verse</label>
            <input id="hifz-start" className="ui-input" type="number" inputMode="numeric" min={1} max={totalVerses} value={start} onChange={(event) => setStart(event.target.value)} />
            <span aria-hidden="true">{h.to}</span>
            <label className="visually-hidden" htmlFor="hifz-end">To verse</label>
            <input id="hifz-end" className="ui-input" type="number" inputMode="numeric" min={1} max={totalVerses} value={end} onChange={(event) => setEnd(event.target.value)} />
          </div>
        </div>
        <div className="ui-field">
          <span className="ui-label" id="hifz-verse-repeats">{h.repeatVerse}</span>
          <RadioGroup className="hifz-segments" value={String(verseRepeats)} onValueChange={(next) => setVerseRepeats(Number(next))} aria-labelledby="hifz-verse-repeats">
            {verseRepeatOptions.map((count) => <RadioItem key={count} type="button" value={String(count)}   aria-label={count === 0 ? "Until stopped" : `${count} ${count === 1 ? "time" : "times"}`}>{repeatLabel(count)}</RadioItem>)}
          </RadioGroup>
        </div>
        <div className="ui-field">
          <span className="ui-label" id="hifz-range-repeats">{h.repeatPassage}</span>
          <RadioGroup className="hifz-segments" value={String(rangeRepeats)} onValueChange={(next) => setRangeRepeats(Number(next))} aria-labelledby="hifz-range-repeats">
            {rangeRepeatOptions.map((count) => <RadioItem key={count} type="button" value={String(count)}   aria-label={count === 0 ? "Until stopped" : `${count} ${count === 1 ? "time" : "times"}`}>{repeatLabel(count)}</RadioItem>)}
          </RadioGroup>
        </div>
      </div>
      <div className="hifz-actions">
        <Switch className="ui-switch-row" type="button"  checked={hideArabic} onClick={() => onHideArabic(!hideArabic)}>
          <span className="ui-switch" aria-hidden="true" data-checked={hideArabic ? "true" : undefined}><span className="ui-switch-thumb" /></span>
          <EyeOff size={15} aria-hidden="true" /> {h.hide}
        </Switch>
        {session
          ? <button className="ui-btn ui-btn-secondary" type="button" onClick={onStop}><Square size={14} aria-hidden="true" /> {h.stop}</button>
          : <button className="ui-btn" type="button" onClick={() => onStart({ start: from, end: to, verseRepeats, rangeRepeats })}><Play size={15} aria-hidden="true" /> {h.start} {from === to ? from : `${from}–${to}`}</button>}
      </div>
      {session ? <p className="hifz-status" aria-live="polite">Verse repeat {session.verseRound}{session.verseRepeats ? ` of ${session.verseRepeats}` : ""} · passage round {session.rangeRound}{session.rangeRepeats ? ` of ${session.rangeRepeats}` : ""}</p> : null}
    </section>
  );
}
