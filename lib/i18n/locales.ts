/** The website interface is English. Legacy prefixes are recognized only for redirects. */
export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const localeDetails: Record<Locale, { name: string; english: string; dir: "ltr" | "rtl"; ogLocale: string; reviewed: boolean }> = {
  en: { name: "English", english: "English", dir: "ltr", ogLocale: "en_US", reviewed: true },
};
const legacyPrefixes = ["en", "hi", "bn", "ur", "ar", "id", "tr", "fr", "es", "zh"] as const;
export function isLegacyLocale(value: unknown): value is (typeof legacyPrefixes)[number] {
  return typeof value === "string" && (legacyPrefixes as readonly string[]).includes(value);
}
export function isLocale(value: unknown): value is Locale {
  return value === "en";
}
