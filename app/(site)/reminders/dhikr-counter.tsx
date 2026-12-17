"use client";
import { AnimatedNumber } from "@/app/ui/animated-number";
import { RadioGroup, RadioItem } from "@/app/ui/radio-group";
import { Toggle } from "@/app/ui/toggle";


import { useCallback, useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import { localDateKey } from "@/lib/quran/meta";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import { showToast } from "@/app/ui/toast-viewport";
import { readMigratedLocalStorageItem, writeMigratedLocalStorageItem } from "@/lib/storage/local-storage-migration";

const phrases = [
  { id: "subhanallah", arabic: "سُبْحَانَ ٱللَّٰهِ", latin: "SubhanAllah", meaning: "Glory be to Allah" },
  { id: "alhamdulillah", arabic: "ٱلْحَمْدُ لِلَّٰهِ", latin: "Alhamdulillah", meaning: "All praise is for Allah" },
  { id: "allahuakbar", arabic: "ٱللَّٰهُ أَكْبَرُ", latin: "Allahu Akbar", meaning: "Allah is the Greatest" },
  { id: "tahlil", arabic: "لَا إِلَٰهَ إِلَّا ٱللَّٰهُ", latin: "La ilaha illallah", meaning: "There is no god but Allah" },
  { id: "istighfar", arabic: "أَسْتَغْفِرُ ٱللَّٰهَ", latin: "Astaghfirullah", meaning: "I seek Allah's forgiveness" },
  { id: "salawat", arabic: "ٱللَّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ", latin: "Allahumma salli 'ala Muhammad", meaning: "O Allah, send blessings upon Muhammad" },
  { id: "hawqala", arabic: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِٱللَّٰهِ", latin: "La hawla wa la quwwata illa billah", meaning: "There is no power or strength except through Allah" },
] as const;
const targets = [33, 99, 100] as const;

type PhraseId = (typeof phrases)[number]["id"];
type DhikrState = { date: string; phrase: PhraseId; target: number; counts: Partial<Record<PhraseId, number>>; lifetime: number };

const storageKey = "islamiclib-dhikr";
const changeEvent = "islamiclib-dhikr-change";

function read() {
  return readMigratedLocalStorageItem(storageKey) ?? "";
}

function parse(snapshot: string, today: string): DhikrState {
  const fallback: DhikrState = { date: today, phrase: "subhanallah", target: 33, counts: {}, lifetime: 0 };
  try {
    const value = JSON.parse(snapshot || "null") as Partial<DhikrState> | null;
    if (!value || typeof value !== "object") return fallback;
    const phrase = phrases.some((item) => item.id === value.phrase) ? value.phrase as PhraseId : fallback.phrase;
    const target = targets.includes(value.target as (typeof targets)[number]) ? Number(value.target) : fallback.target;
    const lifetime = Number.isFinite(value.lifetime) ? Math.max(0, Number(value.lifetime)) : 0;
    // Counts start fresh each day; the lifetime total carries over.
    const counts = value.date === today && value.counts && typeof value.counts === "object" ? value.counts : {};
    return { date: today, phrase, target, counts, lifetime };
  } catch {
    return fallback;
  }
}

function write(state: DhikrState) {
  try {
    writeMigratedLocalStorageItem(storageKey, JSON.stringify(state));
    window.dispatchEvent(new Event(changeEvent));
  } catch {
    // Storage unavailable; the counter still works until the page reloads.
  }
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(changeEvent, listener);
  };
}

/** A tasbih counter: tap the bead to count, with a daily tally kept on this device. */
export function DhikrCounter() {
  const hydrated = useHydrated();
  const now = useNow(0);
  const snapshot = useSyncExternalStore(subscribe, read, () => "");
  const today = hydrated && now ? localDateKey(new Date(now)) : "";
  const state = parse(snapshot, today);
  const phrase = phrases.find((item) => item.id === state.phrase) ?? phrases[0];
  const count = state.counts[phrase.id] ?? 0;
  const lap = count % state.target;
  const rounds = Math.floor(count / state.target);
  const progress = count && lap === 0 ? 1 : lap / state.target;
  const todayTotal = Object.values(state.counts).reduce((sum, value) => sum + (value ?? 0), 0);

  const change = useCallback((patch: Partial<DhikrState>) => {
    write({ ...parse(read(), localDateKey(new Date())), ...patch });
  }, []);

  function increment() {
    const current = parse(read(), localDateKey(new Date()));
    const next = (current.counts[phrase.id] ?? 0) + 1;
    write({ ...current, counts: { ...current.counts, [phrase.id]: next }, lifetime: current.lifetime + 1 });
    if (next % current.target === 0) {
      navigator.vibrate?.([30, 60, 30]);
      showToast(`${current.target} × ${phrase.latin}`, "success", { description: next === current.target ? "May it be accepted." : `${next / current.target} rounds today.` });
    } else {
      navigator.vibrate?.(12);
    }
  }

  function reset() {
    const current = parse(read(), localDateKey(new Date()));
    write({ ...current, counts: { ...current.counts, [phrase.id]: 0 } });
  }

  const radius = 92;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="dhikr-card">
      <RadioGroup className="dhikr-phrases" value={phrase.id} onValueChange={(next) => change({ phrase: next as PhraseId })} aria-label="Choose a dhikr">
        {phrases.map((item) => (
          <RadioItem key={item.id} type="button" value={item.id}  className="dhikr-phrase" >
            {item.latin}
          </RadioItem>
        ))}
      </RadioGroup>
      <button className="dhikr-bead" type="button" onClick={increment} aria-label={`Count ${phrase.latin}. ${count} today.`} disabled={!hydrated}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle className="dhikr-track" cx="100" cy="100" r={radius} />
          <circle className="dhikr-progress" cx="100" cy="100" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} />
        </svg>
        <span className="dhikr-bead-inner">
          <span className="dhikr-arabic" lang="ar" dir="rtl">{phrase.arabic}</span>
          <strong className="dhikr-count" aria-live="polite"><AnimatedNumber value={hydrated ? lap || (count ? state.target : 0) : 0} /></strong>
          <small>of {state.target}{rounds ? ` · ${rounds} ${rounds === 1 ? "round" : "rounds"}` : ""}</small>
        </span>
      </button>
      <p className="dhikr-meaning">“{phrase.meaning}”</p>
      <div className="dhikr-foot">
        <div className="ui-tabs-list" role="group" aria-label="Count target">
          {targets.map((target) => <Toggle key={target} type="button" className="ui-tab" pressed={state.target === target} onClick={() => change({ target })}>{target}</Toggle>)}
        </div>
        <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={reset} disabled={!count}><RotateCcw size={13} aria-hidden="true" /> Reset</button>
      </div>
      <p className="dhikr-tally">{hydrated ? <>Today: <strong><AnimatedNumber value={todayTotal} grouped /></strong> · All time on this device: <strong><AnimatedNumber value={state.lifetime} grouped /></strong></> : "\u00a0"}</p>
    </div>
  );
}
