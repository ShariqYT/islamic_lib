"use client";
import { Checkbox } from "@/app/ui/checkbox";
import { RadioGroup, RadioItem } from "@/app/ui/radio-group";
import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";


import Link from "next/link";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowRight, BookOpenCheck, CalendarCheck2, Check, ChevronDown, PartyPopper, RotateCcw, Target } from "lucide-react";
import { khatamDayOptions, khatamStatus, parseKhatamPlan, toggleKhatamDay, completeKhatamSurah, updateKhatamPosition, type KhatamPlan } from "@/lib/quran/khatam";
import { localDateKey } from "@/lib/quran/meta";
import type { KhatamPortion } from "@/lib/quran/divisions";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { readMigratedLocalStorageItem, removeMigratedLocalStorageItem, writeMigratedLocalStorageItem } from "@/lib/storage/local-storage-migration";

const storageKey = "islamiclib-quran-khatam";
const changeEvent = "islamiclib-quran-khatam-change";

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => { window.removeEventListener("storage", listener); window.removeEventListener(changeEvent, listener); };
}
function readSnapshot() {
  return readMigratedLocalStorageItem(storageKey) ?? "";
}
function writePlan(plan: KhatamPlan | null) {
  try {
    if (plan) writeMigratedLocalStorageItem(storageKey, JSON.stringify(plan));
    else removeMigratedLocalStorageItem(storageKey);
    window.dispatchEvent(new Event(changeEvent));
  } catch {
    // Without storage the plan lasts for this visit only.
  }
}

export function recordKhatamPosition(surah: number, verse: number) {
  const plan = parseKhatamPlan(readSnapshot());
  if (!plan) return;
  const next = updateKhatamPosition(plan, surah, verse);
  if (next !== plan) writePlan(next);
}

export function recordKhatamNextSurah(surah: number) {
  const plan = parseKhatamPlan(readSnapshot());
  if (!plan) return;
  const next = completeKhatamSurah(plan, surah);
  if (next !== plan) writePlan(next);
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
  const { t } = useI18n();
  const k = t.khatam;
  const [days, setDays] = useState<number>(30);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleMounted, setScheduleMounted] = useState(false);
  useEffect(() => {
    if (scheduleOpen) return;
    const timeout = window.setTimeout(() => setScheduleMounted(false), 350);
    return () => window.clearTimeout(timeout);
  }, [scheduleOpen]);

  if (!hydrated || !now) return <section className="khatam-card khatam-card-skeleton" aria-hidden="true" />;

  const todayKey = localDateKey(new Date(now));

  if (!plan) {
    return (
      <section className="khatam-card" aria-labelledby="khatam-title">
        <div className="khatam-intro">
          <span className="khatam-icon" aria-hidden="true"><Target size={22} /></span>
          <div>
            <p className="quran-kicker">{k.planner}</p>
            <h2 id="khatam-title">{k.title}</h2>
            <p>{k.body}</p>
          </div>
        </div>
        <RadioGroup className="khatam-options" value={String(days)} onValueChange={(next) => setDays(Number(next) as typeof days)} aria-label={k.planner}>
          {khatamDayOptions.map((option) => (
            <RadioItem key={option} type="button" value={String(option)}  className="khatam-option" >
              <strong>{option}</strong><small>{option === 30 ? k.juzADay : k.days}</small>
            </RadioItem>
          ))}
        </RadioGroup>
        <div className="khatam-start">
          <span>{fill(k.pagesADay, { pages: Math.round((604 / days) * 10) / 10 })}</span>
          <button className="ui-btn" type="button" onClick={() => startPlan(days, todayKey)}>
            <CalendarCheck2 size={16} aria-hidden="true" /> {k.start}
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

  const paceText = status.finished ? k.complete
    : status.behind ? fill(k.behind, { count: status.behind })
      : status.ahead ? fill(k.ahead, { count: status.ahead }) : k.onTrack;

  return (
    <section className="khatam-card" aria-labelledby="khatam-title" data-finished={status.finished ? "true" : undefined}>
      <div className="khatam-head">
        <div className="khatam-ring" style={ring} role="img" aria-label={`${status.completed} of ${plan.days} portions read`}>
          <span><strong>{status.percent}%</strong><small>{status.completed}/{plan.days}</small></span>
        </div>
        <div className="khatam-head-copy">
          <p className="quran-kicker">{fill(k.plan, { days: plan.days })}</p>
          <h2 id="khatam-title">{status.finished ? k.complete : fill(k.dayOf, { day: status.scheduledDay, days: plan.days })}</h2>
          <p><span className="khatam-pace" data-pace={status.finished ? "done" : status.behind ? "behind" : "on-track"}>{paceText}</span> · {status.pagesPerDay} pages a day · finishes {new Date(`${status.finishDate}T12:00:00`).toLocaleDateString("en", { month: "short", day: "numeric" })}</p>
        </div>
      </div>
      {status.finished ? (
        <div className="khatam-today khatam-done">
          <PartyPopper size={22} aria-hidden="true" />
          <div><strong>{k.done}</strong><span>{k.doneBody}</span></div>
          <button className="ui-btn" type="button" onClick={() => save(null)}><RotateCcw size={15} aria-hidden="true" /> {k.newPlan}</button>
        </div>
      ) : status.nextPortion ? (
        <div className="khatam-today">
          <div className="khatam-today-copy">
            <small>{status.nextPortion.day === status.scheduledDay ? k.today : status.nextPortion.day < status.scheduledDay ? k.catchUp : k.readAhead} · {status.nextPortion.day}</small>
            <strong>{portionLabel(status.nextPortion, surahNames)}</strong>
            <span>{fill(k.pages, { from: status.nextPortion.fromPage, to: status.nextPortion.toPage })}</span>
          </div>
          <div className="khatam-today-actions">
            <Link className="ui-btn" href={`/quran/${status.nextPortion.start.surah}#v-${status.nextPortion.start.verse}`}>{k.readNow} <ArrowRight size={15} aria-hidden="true" /></Link>
            <button className="ui-btn ui-btn-secondary" type="button" onClick={() => markRead(status.nextPortion!)}><Check size={15} aria-hidden="true" /> {k.markRead}</button>
          </div>
        </div>
      ) : null}
      {plan.position ? <div className="khatam-position"><span>Last reading position</span><Link href={`/quran/${plan.position.surah}#v-${plan.position.verse}`}>{surahNames[plan.position.surah] ?? `Surah ${plan.position.surah}`} · verse {plan.position.verse} <ArrowRight size={15} aria-hidden="true" /></Link></div> : null}
      <p className="khatam-explainer">Your reading position is saved on this device. Choosing the next surah marks the current surah as read; portions are completed when all their surahs are marked read. You can also mark portions yourself.</p>
      <Disclosure className="khatam-schedule" open={scheduleOpen} onOpenChange={(open) => { if (open) setScheduleMounted(true); setScheduleOpen(open); }}>
        <DisclosureTrigger><BookOpenCheck size={15} aria-hidden="true" /> {k.allPortions} <ChevronDown className="khatam-chevron" size={15} aria-hidden="true" /></DisclosureTrigger>{scheduleMounted && <DisclosureContent forceMount>
        <ol>
          {status.portions.map((portion) => (
            <li key={portion.day} data-done={done.has(portion.day) ? "true" : undefined} data-today={portion.day === status.scheduledDay ? "true" : undefined}>
              <Checkbox className="khatam-check" checked={done.has(portion.day)} aria-label={`Day ${portion.day}: ${portionLabel(portion, surahNames)} — ${done.has(portion.day) ? "read" : "not read yet"}`} onCheckedChange={() => markRead(portion)} />
              <span className="khatam-day">Day {portion.day}</span>
              <Link href={`/quran/${portion.start.surah}#v-${portion.start.verse}`}>{portionLabel(portion, surahNames)}</Link>
              <small>p. {portion.fromPage}–{portion.toPage}</small>
            </li>
          ))}
        </ol>
        <button className="ui-btn ui-btn-ghost ui-btn-sm khatam-reset" type="button" onClick={() => void reset()}><RotateCcw size={13} aria-hidden="true" /> {k.reset}</button>
      </DisclosureContent>}</Disclosure>
    </section>
  );
}
