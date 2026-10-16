"use client";

import Link from "next/link";
import { useCallback, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowRight, BookOpenCheck, CalendarCheck2, Check, ChevronDown, PartyPopper, RotateCcw, Target } from "lucide-react";
import { khatamDayOptions, khatamStatus, parseKhatamPlan, toggleKhatamDay, type KhatamPlan } from "@/lib/quran/khatam";
import { localDateKey } from "@/lib/quran/meta";
import type { KhatamPortion } from "@/lib/quran/divisions";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";

const storageKey = "nasheedlibrary-quran-khatam";
const changeEvent = "nasheedlibrary-quran-khatam-change";

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => { window.removeEventListener("storage", listener); window.removeEventListener(changeEvent, listener); };
}
function readSnapshot() {
  try { return window.localStorage.getItem(storageKey) ?? ""; } catch { return ""; }
}
function writePlan(plan: KhatamPlan | null) {
  try {
    if (plan) window.localStorage.setItem(storageKey, JSON.stringify(plan));
    else window.localStorage.removeItem(storageKey);
    window.dispatchEvent(new Event(changeEvent));
  } catch {
    // Without storage the plan lasts for this visit only.
  }
}

export function useKhatamPlan() {
  const snapshot = useSyncExternalStore(subscribe, readSnapshot, () => "");
  const plan = parseKhatamPlan(snapshot);
  const save = useCallback((next: KhatamPlan | null) => writePlan(next), []);
  return { plan, save };
}

type SurahNames = Record<number, string>;

function startPlan(days: number, startDate: string) {
  writePlan({ days, startDate, done: [], createdAt: Date.now() });
  showToast("Khatam plan started", "success", { description: `${days} days · may Allah make it easy.` });
}

function portionLabel(portion: KhatamPortion, names: SurahNames) {
  const start = `${names[portion.start.surah] ?? `Surah ${portion.start.surah}`} ${portion.start.verse}`;
  const end = portion.end.surah === portion.start.surah ? `${portion.end.verse}` : `${names[portion.end.surah] ?? `Surah ${portion.end.surah}`} ${portion.end.verse}`;
  return `${start} – ${end}`;
}

/** Plan a full reading of the Qur'an over 7–60 days, with daily portions by mushaf page. Stays on this device. */
export function KhatamPlanner({ surahNames }: { surahNames: SurahNames }) {
  const hydrated = useHydrated();
  const now = useNow(0);
  const { plan, save } = useKhatamPlan();
  const [days, setDays] = useState<number>(30);

  if (!hydrated || !now) return <section className="khatam-card khatam-card-skeleton" aria-hidden="true" />;

  const todayKey = localDateKey(new Date(now));

  if (!plan) {
    return (
      <section className="khatam-card" aria-labelledby="khatam-title">
        <div className="khatam-intro">
          <span className="khatam-icon" aria-hidden="true"><Target size={22} /></span>
          <div>
            <p className="quran-kicker">Khatam planner</p>
            <h2 id="khatam-title">Finish the whole Qur&apos;an, at your pace.</h2>
            <p>Choose how many days. Each day gets an equal portion of the mushaf, starting on a page boundary.</p>
          </div>
        </div>
        <div className="khatam-options" role="radiogroup" aria-label="Days to finish">
          {khatamDayOptions.map((option) => (
            <button key={option} type="button" role="radio" aria-checked={days === option} className="khatam-option" onClick={() => setDays(option)}>
              <strong>{option}</strong><small>{option === 30 ? "days · a juz a day" : "days"}</small>
            </button>
          ))}
        </div>
        <div className="khatam-start">
          <span>About <strong>{Math.round((604 / days) * 10) / 10}</strong> pages a day</span>
          <button className="ui-btn" type="button" onClick={() => startPlan(days, todayKey)}>
            <CalendarCheck2 size={16} aria-hidden="true" /> Start my plan
          </button>
        </div>
      </section>
    );
  }

  const status = khatamStatus(plan, todayKey);
  const done = new Set(plan.done);
  const ring = { "--khatam-progress": `${status.percent * 3.6}deg` } as CSSProperties;

  function markRead(portion: KhatamPortion) {
    if (!plan) return;
    const next = toggleKhatamDay(plan, portion.day);
    save(next);
    if (next.done.length >= next.days) showToast("Khatam complete — alhamdulillah!", "success", { description: "May it be accepted from you." });
    else if (!done.has(portion.day)) showToast(`Day ${portion.day} marked as read`, "success", { description: `${next.done.length} of ${next.days} portions done.` });
  }

  async function reset() {
    if (!await confirmAction({ title: "Reset this khatam plan?", description: "Your progress on this device will be cleared.", confirmLabel: "Reset plan", tone: "danger" })) return;
    save(null);
  }

  const paceText = status.finished ? "Completed"
    : status.behind ? `${status.behind} ${status.behind === 1 ? "day" : "days"} behind`
      : status.ahead ? `${status.ahead} ${status.ahead === 1 ? "day" : "days"} ahead` : "On track";

  return (
    <section className="khatam-card" aria-labelledby="khatam-title" data-finished={status.finished ? "true" : undefined}>
      <div className="khatam-head">
        <div className="khatam-ring" style={ring} role="img" aria-label={`${status.completed} of ${plan.days} portions read`}>
          <span><strong>{status.percent}%</strong><small>{status.completed}/{plan.days}</small></span>
        </div>
        <div className="khatam-head-copy">
          <p className="quran-kicker">Khatam · {plan.days}-day plan</p>
          <h2 id="khatam-title">{status.finished ? "Khatam complete." : `Day ${status.scheduledDay} of ${plan.days}`}</h2>
          <p><span className="khatam-pace" data-pace={status.finished ? "done" : status.behind ? "behind" : "on-track"}>{paceText}</span> · {status.pagesPerDay} pages a day · finishes {new Date(`${status.finishDate}T12:00:00`).toLocaleDateString("en", { month: "short", day: "numeric" })}</p>
        </div>
      </div>
      {status.finished ? (
        <div className="khatam-today khatam-done">
          <PartyPopper size={22} aria-hidden="true" />
          <div><strong>You read the whole Qur&apos;an.</strong><span>Alhamdulillah. Start another plan whenever you are ready.</span></div>
          <button className="ui-btn" type="button" onClick={() => save(null)}><RotateCcw size={15} aria-hidden="true" /> New plan</button>
        </div>
      ) : status.nextPortion ? (
        <div className="khatam-today">
          <div className="khatam-today-copy">
            <small>{status.nextPortion.day === status.scheduledDay ? "Today's portion" : status.nextPortion.day < status.scheduledDay ? "Catch up" : "Read ahead"} · day {status.nextPortion.day}</small>
            <strong>{portionLabel(status.nextPortion, surahNames)}</strong>
            <span>Pages {status.nextPortion.fromPage}–{status.nextPortion.toPage}</span>
          </div>
          <div className="khatam-today-actions">
            <Link className="ui-btn" href={`/quran/${status.nextPortion.start.surah}#v-${status.nextPortion.start.verse}`}>Read now <ArrowRight size={15} aria-hidden="true" /></Link>
            <button className="ui-btn ui-btn-secondary" type="button" onClick={() => markRead(status.nextPortion!)}><Check size={15} aria-hidden="true" /> Mark as read</button>
          </div>
        </div>
      ) : null}
      <details className="khatam-schedule">
        <summary><BookOpenCheck size={15} aria-hidden="true" /> All portions <ChevronDown className="khatam-chevron" size={15} aria-hidden="true" /></summary>
        <ol>
          {status.portions.map((portion) => (
            <li key={portion.day} data-done={done.has(portion.day) ? "true" : undefined} data-today={portion.day === status.scheduledDay ? "true" : undefined}>
              <button type="button" className="khatam-check" role="checkbox" aria-checked={done.has(portion.day)} aria-label={`Day ${portion.day}: ${portionLabel(portion, surahNames)} — ${done.has(portion.day) ? "read" : "not read yet"}`} onClick={() => markRead(portion)}>
                {done.has(portion.day) ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : null}
              </button>
              <span className="khatam-day">Day {portion.day}</span>
              <Link href={`/quran/${portion.start.surah}#v-${portion.start.verse}`}>{portionLabel(portion, surahNames)}</Link>
              <small>p. {portion.fromPage}–{portion.toPage}</small>
            </li>
          ))}
        </ol>
        <button className="ui-btn ui-btn-ghost ui-btn-sm khatam-reset" type="button" onClick={() => void reset()}><RotateCcw size={13} aria-hidden="true" /> Reset plan</button>
      </details>
    </section>
  );
}
