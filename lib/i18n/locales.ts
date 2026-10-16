/** Interface languages. Content (titles, lyrics) keeps its own language; this only changes the site's chrome. */
export const locales = ["en", "ur", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const localeCookie = "nl-lang";

export const localeDetails: Record<Locale, { name: string; english: string; dir: "ltr" | "rtl"; ogLocale: string }> = {
  en: { name: "English", english: "English", dir: "ltr", ogLocale: "en_US" },
  ur: { name: "اردو", english: "Urdu", dir: "rtl", ogLocale: "ur_PK" },
  ar: { name: "العربية", english: "Arabic", dir: "rtl", ogLocale: "ar_SA" },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
