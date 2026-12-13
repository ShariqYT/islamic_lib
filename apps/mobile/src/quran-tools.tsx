import { useEffect, useState } from 'react';
import { getTafsir, khatamDayOptions, khatamPortions, tafsirEditions, tafsirFor, type QuranTranslationCode } from '../../desktop/src/services/quran';
import type { QuranState } from './quran-state';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

export function QuranLibraryTools({ state, storageError, onOpen, onStartPlan, onToggleDay }: { state: QuranState; storageError: boolean; onOpen: (surah: number, verse: number) => void; onStartPlan: (days: number) => void; onToggleDay: (day: number) => void }) {
  const [days, setDays] = useState(30);
  return <LocalizedTree language={useMobileLanguage()}><section className="quran-tools" aria-label="Reading tools">
    {storageError && <p className="empty" role="alert">Could not save your reading progress on this device.</p>}
    <details><summary>Bookmarks ({state.bookmarks.length})</summary>{state.bookmarks.length ? <div className="bookmark-list">{state.bookmarks.map((item) => <button className="text-button" key={`${item.surah}:${item.verse}`} onClick={() => onOpen(item.surah, item.verse)}>Surah {item.surah}:{item.verse}</button>)}</div> : <p className="footnote">Save a verse while reading to find it here.</p>}</details>
    <details><summary>Reading plan {state.plan ? `(${state.plan.done.length}/${state.plan.days})` : ''}</summary><div className="plan-create"><label className="field">Days<select value={days} onChange={(event) => setDays(Number(event.target.value))}>{khatamDayOptions.map((option) => <option key={option} value={option}>{option} days</option>)}</select></label><button className="text-button" onClick={() => onStartPlan(days)}>{state.plan ? 'Replace plan' : 'Start plan'}</button></div>{state.plan && <><p className="footnote">Started {state.plan.startDate}. Progress is stored on this device.</p><div className="plan-list">{khatamPortions(state.plan.days).map((portion) => <div className="plan-row" key={portion.day}><input aria-label={`Mark day ${portion.day} complete`} type="checkbox" checked={state.plan!.done.includes(portion.day)} onChange={() => onToggleDay(portion.day)}/><span>Day {portion.day} · pages {portion.fromPage}–{portion.toPage}<small>{portion.start.surah}:{portion.start.verse} – {portion.end.surah}:{portion.end.verse}</small></span><button className="text-button" onClick={() => onOpen(portion.start.surah, portion.start.verse)}>Open</button></div>)}</div></>}</details>
  </section></LocalizedTree>;
}

export function VerseTafsir({ surah, verse, translation }: { surah: number; verse: number; translation: QuranTranslationCode }) {
  const [open, setOpen] = useState(false);
  const [edition, setEdition] = useState(() => tafsirFor(undefined, translation).slug);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => { setEdition(tafsirFor(undefined, translation).slug); }, [translation]);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true); setContent('');
    void getTafsir(edition, surah, verse).then((text) => { if (!cancelled) setContent(text); }).catch(() => { if (!cancelled) setContent('Could not load commentary. Check your connection and try again.'); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, edition, surah, verse]);
  const selected = tafsirEditions.find((item) => item.slug === edition);
  return <LocalizedTree language={useMobileLanguage()}><div><button className="text-button" onClick={() => setOpen(!open)} aria-expanded={open}>Tafsir</button>{open && <div className="tafsir-panel"><label className="field">Commentary<select value={edition} onChange={(event) => setEdition(event.target.value)}>{tafsirEditions.map((item) => <option key={item.slug} value={item.slug}>{item.language} · {item.name}</option>)}</select></label>{loading ? <p role="status">Loading commentary…</p> : <p dir={selected?.direction ?? 'ltr'}>{content}</p>}</div>}</div></LocalizedTree>;
}
