/** Interface languages. Content (titles, lyrics) keeps its own language; this only changes the site's chrome. */
export const legacyLocales = ["en", "hi", "bn", "ur", "ar", "id", "tr", "fr", "es", "zh"] as const;
export type Locale = (typeof legacyLocales)[number];
export const locales: readonly Locale[] = ["en"];
export function isLegacyLocale(value: unknown): value is Locale {
  return typeof value === "string" && (legacyLocales as readonly string[]).includes(value);
}
export const defaultLocale: Locale = "en";
export const localeCookie = "nl-lang";

export const localeDetails: Record<Locale, { name: string; english: string; dir: "ltr" | "rtl"; ogLocale: string; reviewed: boolean }> = {
  en: { name: "English", english: "English", dir: "ltr", ogLocale: "en_US", reviewed: true },
  hi: { name: "हिन्दी", english: "Hindi", dir: "ltr", ogLocale: "hi_IN", reviewed: false },
  bn: { name: "বাংলা", english: "Bengali", dir: "ltr", ogLocale: "bn_BD", reviewed: false },
  ur: { name: "اردو", english: "Urdu", dir: "rtl", ogLocale: "ur_PK", reviewed: true },
  ar: { name: "العربية", english: "Arabic", dir: "rtl", ogLocale: "ar_SA", reviewed: true },
  id: { name: "Bahasa Indonesia", english: "Indonesian", dir: "ltr", ogLocale: "id_ID", reviewed: false },
  tr: { name: "Türkçe", english: "Turkish", dir: "ltr", ogLocale: "tr_TR", reviewed: false },
  fr: { name: "Français", english: "French", dir: "ltr", ogLocale: "fr_FR", reviewed: false },
  es: { name: "Español", english: "Spanish", dir: "ltr", ogLocale: "es_ES", reviewed: false },
  zh: { name: "简体中文", english: "Chinese (Simplified)", dir: "ltr", ogLocale: "zh_CN", reviewed: false },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
