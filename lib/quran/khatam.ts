import { surahVerseCounts } from "@/lib/quran/meta";
import { khatamPortions, pageCount } from "@/lib/quran/divisions";

/** A Qur'an completion (khatam) plan, stored on the device. */
export type KhatamPlan = { days: number; startDate: string; done: number[]; createdAt: number; completedSurahs?: number[]; position?: { surah: number; verse: number } };

export const khatamDayOptions = [7, 10, 15, 20, 30, 60] as const;

function isDateKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parseKhatamPlan(snapshot: string): KhatamPlan | null {
  try {
    const value = JSON.parse(snapshot || "null") as Partial<KhatamPlan> | null;
    if (!value || typeof value !== "object") return null;
    const days = Number(value.days);
    if (!Number.isInteger(days) || days < 1 || days > pageCount || !isDateKey(value.startDate)) return null;
    const done = Array.isArray(value.done) ? [...new Set(value.done.filter((day): day is number => Number.isInteger(day) && day >= 1 && day <= days))].sort((a, b) => a - b) : [];
    const completedSurahs = Array.isArray(value.completedSurahs) ? [...new Set(value.completedSurahs.filter((id): id is number => Number.isInteger(id) && id >= 1 && id <= 114))].sort((a, b) => a - b) : [];
    const position = value.position && Number.isInteger(value.position.surah) && value.position.surah >= 1 && value.position.surah <= 114 && Number.isInteger(value.position.verse) && value.position.verse >= 1 && value.position.verse <= surahVerseCounts[value.position.surah - 1] ? value.position : undefined;
    return { days, startDate: value.startDate, done, createdAt: Number(value.createdAt) || 0, completedSurahs, position };

  } catch {
    return null;
  }
}

/** Whole calendar days between two YYYY-MM-DD keys. */
export function daysBetweenKeys(from: string, to: string) {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export function addDaysToKey(key: string, days: number) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

/** Where a plan stands today: which day the calendar is on, the next unread portion and how far ahead or behind. */
export function khatamStatus(plan: KhatamPlan, todayKey: string) {
  const portions = khatamPortions(plan.days);
  const done = new Set(plan.done);
  const scheduledDay = Math.max(1, Math.min(plan.days, daysBetweenKeys(plan.startDate, todayKey) + 1));
  const nextPortion = portions.find((portion) => !done.has(portion.day)) ?? null;
  const completed = done.size;
  const finished = completed >= plan.days;
  // Today's portion is still due today, so a reader is only behind once a whole day has passed unread,
  // and only ahead after reading past today's portion.
  const behind = Math.max(0, scheduledDay - 1 - completed);
  const ahead = Math.max(0, completed - scheduledDay);
  return {
    portions,
    scheduledDay,
    nextPortion,
    completed,
    finished,
    behind,
    ahead,
    pagesPerDay: Math.round((pageCount / plan.days) * 10) / 10,
    finishDate: addDaysToKey(plan.startDate, plan.days - 1),
    percent: Math.round((completed / plan.days) * 100),
  };
}

export function toggleKhatamDay(plan: KhatamPlan, day: number): KhatamPlan {
  const done = new Set(plan.done);
  if (done.has(day)) done.delete(day);
  else if (day >= 1 && day <= plan.days) done.add(day);
  return { ...plan, done: [...done].sort((a, b) => a - b) };
}

/** Position is a reading marker, not proof that earlier verses were read. */
export function updateKhatamPosition(plan: KhatamPlan, surah: number, verse: number): KhatamPlan {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114 || !Number.isInteger(verse) || verse < 1 || verse > surahVerseCounts[surah - 1]) return plan;
  if (plan.position?.surah === surah && plan.position.verse === verse) return plan;
  return { ...plan, position: { surah, verse } };
}

/** Explicit next-surah navigation marks only the surah being left. No skipped surahs are inferred. */
export function completeKhatamSurah(plan: KhatamPlan, surah: number): KhatamPlan {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return plan;
  const completedSurahs = new Set(plan.completedSurahs ?? []);
  if (completedSurahs.has(surah)) return plan;
  completedSurahs.add(surah);
  const done = new Set(plan.done);
  for (const portion of khatamPortions(plan.days)) {
    let covered = true;
    for (let id = portion.start.surah; id <= portion.end.surah; id++) if (!completedSurahs.has(id)) { covered = false; break; }
    if (covered) done.add(portion.day);
  }
  return { ...plan, completedSurahs: [...completedSurahs].sort((a, b) => a - b), done: [...done].sort((a, b) => a - b) };
}
