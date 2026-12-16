import { ChoiceField } from './choice-field';
import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Bookmark, CalendarDays, ChevronDown } from 'lucide-react';
import { getTafsir, getSurah, getVerse, localDateKey, verseOfTheDayReference, duaOfTheDay, parseVerseRange, khatamDayOptions, khatamPortions, tafsirEditions, tafsirFor, type QuranTranslationCode } from '../../desktop/src/services/quran';
import type { QuranState } from './quran-state';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

export function QuranLibraryTools({ state, storageError, onOpen, onStartPlan, onToggleDay, onCancelPlan }: { state: QuranState; storageError: boolean; onOpen: (surah: number, verse: number) => void; onStartPlan: (days: number) => void; onToggleDay: (day: number) => void; onCancelPlan: () => void }) {
  const [days, setDays] = useState(state.plan?.days ?? 30);
  return <LocalizedTree language={useMobileLanguage()}><section className="quran-tools" aria-label="Reading tools">
    {storageError && <p className="empty" role="alert">Could not save your reading progress on this device.</p>}
    <details><summary><Bookmark size={18}/><span>Bookmarks</span><b>{state.bookmarks.length}</b><ChevronDown size={17}/></summary>{state.bookmarks.length ? <div className="bookmark-list">{state.bookmarks.map((item) => <button className="text-button" key={`${item.surah}:${item.verse}`} onClick={() => onOpen(item.surah, item.verse)}>Surah {item.surah}:{item.verse}</button>)}</div> : <p className="footnote">Save a verse while reading to find it here.</p>}</details>
    <details><summary><CalendarDays size={18}/><span>Reading plan</span>{state.plan && <b>{state.plan.done.length}/{state.plan.days}</b>}<ChevronDown size={17}/></summary><div className="plan-create"><ChoiceField label="Days" value={String(days)} options={khatamDayOptions.map((option) => ({ value: String(option), label: `${option} days` }))} onChange={(value) => setDays(Number(value))}/><button className="text-button" onClick={() => onStartPlan(days)}>{state.plan ? 'Replace plan' : 'Start plan'}</button></div>{state.plan && <><p className="footnote">Started {state.plan.startDate}. Progress is stored on this device.</p><progress className="plan-progress" value={state.plan.done.length} max={state.plan.days} aria-label="Reading plan progress"/><div className="plan-list">{khatamPortions(state.plan.days).map((portion) => <div className="plan-row" key={portion.day}><input aria-label={`Mark day ${portion.day} complete`} type="checkbox" checked={state.plan!.done.includes(portion.day)} onChange={() => onToggleDay(portion.day)}/><span>Day {portion.day} · pages {portion.fromPage}–{portion.toPage}<small>{portion.start.surah}:{portion.start.verse} – {portion.end.surah}:{portion.end.verse}</small></span><button className="text-button" onClick={() => onOpen(portion.start.surah, portion.start.verse)}>Open</button></div>)}</div><button className="text-button" onClick={onCancelPlan}>Cancel plan</button></>}</details>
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
  return <LocalizedTree language={useMobileLanguage()}><div><button className="text-button" onClick={() => setOpen(!open)} aria-expanded={open}>Tafsir</button>{open && <div className="tafsir-panel"><ChoiceField label="Commentary" value={edition} options={tafsirEditions.map((item) => ({ value: item.slug, label: `${item.language} · ${item.name}` }))} onChange={setEdition}/>{loading ? <p role="status">Loading commentary…</p> : <p dir={selected?.direction ?? 'ltr'}>{content}</p>}</div>}</div></LocalizedTree>;
}

const LAST_READ_KEY = 'islamiclib-mobile-last-read-v1';
export function readLastRead(): { surah: number; verse: number } | null {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(LAST_READ_KEY) ?? 'null');
    if (!data || typeof data !== 'object') return null;
    const value = data as { surah?: number; verse?: number };
    return Number.isInteger(value.surah) && value.surah! >= 1 && value.surah! <= 114 && Number.isInteger(value.verse) && value.verse! >= 1 && value.verse! <= 286 ? { surah: value.surah!, verse: value.verse! } : null;
  } catch { return null; }
}
export function saveLastRead(surah: number, verse: number) { try { localStorage.setItem(LAST_READ_KEY, JSON.stringify({ surah, verse })); } catch { /* Reading remains available if storage is full. */ } }

export function QuranDaily({ translation, onOpen }: { translation: QuranTranslationCode; onOpen: (surah: number, verse: number) => void }) {
  const [verse, setVerse] = useState<{ surah: number; verse: number; arabic: string; translation: string } | null>(null);
  const [dua, setDua] = useState<{ surah: number; verse: number; theme: string; arabic: string; translation: string } | null>(null);
  const last = readLastRead();
  useEffect(() => {
    let active = true; setVerse(null); setDua(null);
    void (async () => {
      const today = localDateKey(new Date());
      const [surah, number] = verseOfTheDayReference(today).split(':').map(Number);
      const result = await getVerse(surah!, number!, translation);
      if (active) setVerse({ surah: surah!, verse: number!, arabic: result.text, translation: result.translation });
      const selected = duaOfTheDay(today), range = parseVerseRange(selected.reference);
      const chapter = await getSurah(range.surah, translation);
      const slice = chapter.verses.filter((item) => item.id >= range.from && item.id <= range.to);
      if (active && slice.length) setDua({ surah: range.surah, verse: range.from, theme: selected.theme, arabic: slice.map((item) => item.text).join(' '), translation: slice.map((item) => item.translation).join(' ') });
    })().catch(() => { /* Daily suggestions are optional; the reader remains usable. */ });
    return () => { active = false; };
  }, [translation]);
  return <section className="quran-daily" aria-label="Daily reading">
    {last && <button className="wide-action quran-continue" onClick={() => onOpen(last.surah, last.verse)}><span className="quran-continue-icon"><BookOpen size={20}/></span><span><strong>Continue reading</strong><small>Surah {last.surah}, verse {last.verse}</small></span><ArrowRight size={18}/></button>}
    {verse && <button className="quran-daily-card" onClick={() => onOpen(verse.surah, verse.verse)}><span className="eyebrow">VERSE OF THE DAY · {verse.surah}:{verse.verse}</span><span className="arabic" dir="rtl" lang="ar">{verse.arabic}</span><span>{verse.translation}</span></button>}
    {dua && <button className="quran-daily-card" onClick={() => onOpen(dua.surah, dua.verse)}><span className="eyebrow">DAILY SUPPLICATION · {dua.theme}</span><span className="arabic" dir="rtl" lang="ar">{dua.arabic}</span><span>{dua.translation}</span></button>}
  </section>;
}
