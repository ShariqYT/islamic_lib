/** What a listener can report or correct. Shared by the form, the API and the review queue. */
export const feedbackKinds = ["QURAN_TEXT", "QURAN_TRANSLATION", "TAFSIR", "NASHEED_LYRICS", "NASHEED_DETAILS", "AUDIO", "REMINDERS", "SITE", "OTHER"] as const;
export type FeedbackKind = (typeof feedbackKinds)[number];

export const feedbackStatuses = ["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"] as const;
export type FeedbackStatus = (typeof feedbackStatuses)[number];

export const feedbackTargetTypes = ["verse", "tafsir", "track", "page"] as const;
export type FeedbackTargetType = (typeof feedbackTargetTypes)[number];

/** English labels for the administration queue (the public form uses the interface dictionaries). */
export const feedbackKindLabels: Record<FeedbackKind, string> = {
  QURAN_TEXT: "Qur'an text",
  QURAN_TRANSLATION: "Qur'an translation",
  TAFSIR: "Tafsir",
  NASHEED_LYRICS: "Nasheed lyrics",
  NASHEED_DETAILS: "Nasheed details",
  AUDIO: "Audio",
  REMINDERS: "Reminders & prayer times",
  SITE: "Website",
  OTHER: "Other",
};

/** Where a report points, so reviewers can open it in one click. */
export function feedbackTargetHref(target: { type: FeedbackTargetType; ref: string }) {
  if (target.type === "verse") {
    const [surah, verse] = target.ref.split(":");
    return verse ? `/quran/${surah}#v-${verse}` : `/quran/${surah}`;
  }
  if (target.type === "tafsir") {
    const [, surah, verse] = target.ref.split(":");
    return surah && verse ? `/quran/${surah}#v-${verse}` : "/quran";
  }
  if (target.type === "track") return `/tracks/${encodeURIComponent(target.ref)}`;
  return target.ref.startsWith("/") && !target.ref.startsWith("//") ? target.ref : "/";
}
