"use client";
import { useId, useSyncExternalStore } from "react";
import { SelectField } from "./select";
import { defaultQuranReciter, isQuranReciter, quranReciters, type QuranReciterId } from "@/lib/quran/reciters";

const key = "islamiclib-quran-reciter";
const changeEvent = "islamiclib-quran-reciter-change";
let temporaryChoice: QuranReciterId | null = null;
function snapshot(): QuranReciterId {
  if (temporaryChoice) return temporaryChoice;
  try { const stored = localStorage.getItem(key); return isQuranReciter(stored) ? stored : defaultQuranReciter; }
  catch { return defaultQuranReciter; }
}
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => { window.removeEventListener("storage", listener); window.removeEventListener(changeEvent, listener); };
}
function choose(value: QuranReciterId) {
  if (!isQuranReciter(value)) return;
  try { localStorage.setItem(key, value); temporaryChoice = null; }
  catch { temporaryChoice = value; }
  window.dispatchEvent(new Event(changeEvent));
}
/** Shared by prayer learning and Qur'an reading; no audio request occurs just by selecting. */
export function useQuranReciter() {
  return [useSyncExternalStore(subscribe, snapshot, () => defaultQuranReciter), choose] as const;
}
export function QuranReciterSelect({ value, onChange }: { value: QuranReciterId; onChange: (value: QuranReciterId) => void }) {
  const id = useId();
  return <div className="quran-reciter-field" lang="en" dir="ltr"><label htmlFor={id}>Qur’an reciter</label><SelectField id={id} aria-label="Qur’an reciter" value={value} onValueChange={(next) => { if (isQuranReciter(next)) onChange(next); }} options={quranReciters.map((reciter) => ({ value: reciter.id, label: reciter.name }))} /></div>;
}
