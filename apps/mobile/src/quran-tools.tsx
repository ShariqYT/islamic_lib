import { useEffect, useState } from 'react';
import { getTafsir, khatamDayOptions, khatamPortions, localDateKey, tafsirEditions, tafsirFor, toggleKhatamDay, type QuranTranslationCode } from '../../desktop/src/services/quran';
import type { KhatamPlan } from '../../desktop/src/types';

const KEY = 'islamiclib-mobile-quran-v1';
type Bookmark = { surah: number; verse: number };
type QuranState = { bookmarks: Bookmark[]; plan: KhatamPlan | null };
const initial: QuranState = { bookmarks: [], plan: null };

export function readQuranState(): QuranState {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!stored || typeof stored !== 'object') return initial;
    const value = stored as Partial<QuranState>;
    const bookmarks = Array.isArray(value.bookmarks) ? value.bookmarks.filter((item) => Number.isInteger(item?.surah) && item.surah >= 1 && item.surah <= 114 && Number.isInteger(item.verse) && item.verse >= 1 && item.verse <= 286).slice(0, 1000) : [];
    const p = value.plan;
    const plan = p && khatamDayOptions.some((days) => days === p.days) && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) && Array.isArray(p.done) && Number.isFinite(p.createdAt)
      ? { ...p, done: [...new Set(p.done.filter((day) => Number.isInteger(day) && day >= 1 && day <= p.days))] } : null;
    return { bookmarks, plan };
  } catch { return initial; }
}
export function writeQuranState(value: QuranState): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; }
}

export function useQuranTools() {
  const [state, setState] = useState(readQuranState);
  const [storageError, setStorageError] = useState(false);
  function update(next: QuranState) { if (writeQuranState(next)) { setState(next); setStorageError(false); } else setStorageError(true); }
  function toggleBookmark(surah: number, verse: number) {
    const found = state.bookmarks.some((entry) => entry.surah === surah && entry.verse === verse);
    update({ ...state, bookmarks: found ? state.bookmarks.filter((entry) => entry.surah !== surah || entry.verse !== verse) : [...state.bookmarks, { surah, verse }] });
  }
  function startPlan(days: number) {
    if (!khatamDayOptions.some((option) => option === days)) return;
    if (state.plan && !window.confirm('Replace your current reading plan?')) return;
    update({ ...state, plan: { days, startDate: localDateKey(new Date()), done: [], createdAt: Date.now() } });
  }
  function toggleDay(day: number) { if (state.plan) update({ ...state, plan: toggleKhatamDay(state.plan, day) }); }
  return { state, storageError, toggleBookmark, startPlan, toggleDay };
}

export function QuranLibraryTools({ state, storageError, onOpen, onStartPlan, onToggleDay }: { state: QuranState; storageError: boolean; onOpen: (surah: number, verse: number) => void; onStartPlan: (days: number) => void; onToggleDay: (day: number) => void }) {
  const [days, setDays] = useState(30);
  return <section className="quran-tools" aria-label="Reading tools">
    {storageError && <p className="empty" role="alert">Could not save your reading progress on this device.</p>}
    <details><summary>Bookmarks ({state.bookmarks.length})</summary>{state.bookmarks.length ? <div className="bookmark-list">{state.bookmarks.map((item) => <button className="text-button" key={`${item.surah}:${item.verse}`} onClick={() => onOpen(item.surah, item.verse)}>Surah {item.surah}:{item.verse}</button>)}</div> : <p className="footnote">Save a verse while reading to find it here.</p>}</details>
    <details><summary>Reading plan {state.plan ? `(${state.plan.done.length}/${state.plan.days})` : ''}</summary><div className="plan-create"><label className="field">Days<select value={days} onChange={(event) => setDays(Number(event.target.value))}>{khatamDayOptions.map((option) => <option key={option} value={option}>{option} days</option>)}</select></label><button className="text-button" onClick={() => onStartPlan(days)}>{state.plan ? 'Replace plan' : 'Start plan'}</button></div>{state.plan && <><p className="footnote">Started {state.plan.startDate}. Progress is stored on this device.</p><div className="plan-list">{khatamPortions(state.plan.days).map((portion) => <div className="plan-row" key={portion.day}><input aria-label={`Mark day ${portion.day} complete`} type="checkbox" checked={state.plan!.done.includes(portion.day)} onChange={() => onToggleDay(portion.day)}/><span>Day {portion.day} · pages {portion.fromPage}–{portion.toPage}<small>{portion.start.surah}:{portion.start.verse} – {portion.end.surah}:{portion.end.verse}</small></span><button className="text-button" onClick={() => onOpen(portion.start.surah, portion.start.verse)}>Open</button></div>)}</div></>}</details>
  </section>;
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
  return <div><button className="text-button" onClick={() => setOpen(!open)} aria-expanded={open}>Tafsir</button>{open && <div className="tafsir-panel"><label className="field">Commentary<select value={edition} onChange={(event) => setEdition(event.target.value)}>{tafsirEditions.map((item) => <option key={item.slug} value={item.slug}>{item.language} · {item.name}</option>)}</select></label>{loading ? <p role="status">Loading commentary…</p> : <p dir={selected?.direction ?? 'ltr'}>{content}</p>}</div>}</div>;
}
