/** BCP 47 tags for the catalog's language names, used for `lang` attributes and script-aware fonts. */
const languageTags: Record<string, string> = {
  arabic: "ar",
  urdu: "ur",
  bengali: "bn",
  bangla: "bn",
  english: "en",
  malay: "ms",
  indonesian: "id",
  turkish: "tr",
  hindi: "hi",
  french: "fr",
  spanish: "es",
  russian: "ru",
  swedish: "sv",
  chinese: "zh",
};

const rightToLeft = new Set(["ar", "ur", "fa", "he"]);

export function languageTag(language?: string | null): string | undefined {
  if (!language) return undefined;
  return languageTags[language.trim().toLowerCase()];
}

export function isRightToLeft(language?: string | null): boolean {
  const tag = languageTag(language) ?? language?.trim().toLowerCase();
  return Boolean(tag && rightToLeft.has(tag));
}

/** Detects whether text is mostly written in Arabic script (Arabic, Urdu, Persian…). */
export function hasArabicScript(text?: string | null): boolean {
  return Boolean(text && /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u.test(text));
}
