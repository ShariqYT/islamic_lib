/**
 * Listening metadata shared by the catalog, uploads, administration and the player.
 * Safe to import from client components.
 */

/** How a recording is performed — many listeners look specifically for voice-only nasheeds. */
export const instrumentationValues = ["VOCALS_ONLY", "DAFF", "INSTRUMENTS"] as const;
export type Instrumentation = (typeof instrumentationValues)[number];

export const instrumentationDetails: Record<Instrumentation, { label: string; short: string; hint: string; param: string; heading: string }> = {
  VOCALS_ONLY: { label: "Vocals only", short: "Vocals only", hint: "Voices only — no instruments or percussion", param: "vocals", heading: "Vocals-only nasheeds" },
  DAFF: { label: "Vocals with daff", short: "With daff", hint: "Voices with a daff or light percussion", param: "daff", heading: "Nasheeds with daff" },
  INSTRUMENTS: { label: "With instruments", short: "Instruments", hint: "Includes musical instruments", param: "instruments", heading: "Nasheeds with instruments" },
};

export function isInstrumentation(value: unknown): value is Instrumentation {
  return typeof value === "string" && (instrumentationValues as readonly string[]).includes(value);
}

/** Maps the short URL value (`?sound=vocals`) to the stored value. */
export function instrumentationFromParam(value?: string | null): Instrumentation | undefined {
  if (!value) return undefined;
  const lower = value.toLowerCase();
  return instrumentationValues.find((key) => instrumentationDetails[key].param === lower || key.toLowerCase() === lower);
}

/** Moods power the stations; occasions power the Ramadan & Eid collections. */
export const moodValues = ["CALM", "SLEEP", "FOCUS", "KIDS", "RAMADAN", "EID"] as const;
export type Mood = (typeof moodValues)[number];
export const maxMoodsPerTrack = 4;

export type MoodDetails = {
  label: string;
  slug: string;
  kind: "mood" | "occasion";
  title: string;
  description: string;
  /** Two colours for the station artwork gradient. */
  colors: [string, string];
};

export const moodDetails: Record<Mood, MoodDetails> = {
  CALM: { label: "Calm", slug: "calm", kind: "mood", title: "Calm", description: "Gentle voices for a quieter heart.", colors: ["#7c8ce0", "#9fd8cf"] },
  SLEEP: { label: "Sleep", slug: "sleep", kind: "mood", title: "Sleep", description: "Soft, slow nasheeds to wind down the day.", colors: ["#3b3f78", "#7a6bb8"] },
  FOCUS: { label: "Focus", slug: "focus", kind: "mood", title: "Focus", description: "Steady recordings for study, work and reflection.", colors: ["#2f7c8f", "#86c7a8"] },
  KIDS: { label: "Kids", slug: "kids", kind: "mood", title: "Kids", description: "Bright, simple nasheeds for young listeners.", colors: ["#f2a65a", "#f27a8a"] },
  RAMADAN: { label: "Ramadan", slug: "ramadan", kind: "occasion", title: "Ramadan", description: "Nasheeds for the blessed month — suhoor, iftar and the last ten nights.", colors: ["#2e3a6e", "#c9a45c"] },
  EID: { label: "Eid", slug: "eid", kind: "occasion", title: "Eid", description: "Joyful nasheeds for Eid al-Fitr and Eid al-Adha.", colors: ["#3f8f6b", "#e7c76a"] },
};

export const stationMoods = moodValues.filter((mood) => moodDetails[mood].kind === "mood");

export function isMood(value: unknown): value is Mood {
  return typeof value === "string" && (moodValues as readonly string[]).includes(value);
}

export function moodFromSlug(slug?: string | null): Mood | undefined {
  if (!slug) return undefined;
  const lower = slug.toLowerCase();
  return moodValues.find((mood) => moodDetails[mood].slug === lower);
}

/** Keeps known moods only, without duplicates, in a stable order. */
export function normalizeMoods(values: unknown): Mood[] {
  if (!Array.isArray(values)) return [];
  const wanted = new Set(values.filter(isMood));
  return moodValues.filter((mood) => wanted.has(mood)).slice(0, maxMoodsPerTrack);
}
