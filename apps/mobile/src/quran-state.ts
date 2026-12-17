import { useState } from 'react';
import { confirmAction, notify } from './feedback';
import { khatamDayOptions, localDateKey, toggleKhatamDay } from '../../desktop/src/services/quran';
import type { KhatamPlan } from '../../desktop/src/types';

const KEY = 'islamiclib-mobile-quran-v1';
type Bookmark = { surah: number; verse: number };
export type QuranState = { bookmarks: Bookmark[]; plan: KhatamPlan | null };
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
  function update(next: QuranState) { if (writeQuranState(next)) { setState(next); setStorageError(false); return true; } setStorageError(true); notify('Could not save reading progress on this device.', 'error'); return false; }
  function toggleBookmark(surah: number, verse: number) {
    const found = state.bookmarks.some((entry) => entry.surah === surah && entry.verse === verse);
    if (update({ ...state, bookmarks: found ? state.bookmarks.filter((entry) => entry.surah !== surah || entry.verse !== verse) : [...state.bookmarks, { surah, verse }] })) notify(found ? 'Bookmark removed.' : 'Verse bookmarked.');
  }
  async function startPlan(days: number) {
    if (!khatamDayOptions.some((option) => option === days)) return;
    if (state.plan && !await confirmAction('Replace your current reading plan?')) return;
    if (update({ ...state, plan: { days, startDate: localDateKey(new Date()), done: [], createdAt: Date.now() } })) notify('Reading plan started.');
  }
  async function cancelPlan() { if (state.plan && await confirmAction('Cancel your reading plan?') && update({ ...state, plan: null })) notify('Reading plan cancelled.'); }
  function toggleDay(day: number) { if (state.plan && update({ ...state, plan: toggleKhatamDay(state.plan, day) })) notify(state.plan.done.includes(day) ? 'Day marked incomplete.' : 'Day marked complete.'); }
  return { state, storageError, toggleBookmark, startPlan, cancelPlan, toggleDay };
}
