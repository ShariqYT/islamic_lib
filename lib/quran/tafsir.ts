import type { QuranTranslationCode } from "@/lib/quran/meta";

/**
 * Commentaries from the open Tafsir API (https://github.com/spa5k/tafsir_api, MIT; texts from Quran.com,
 * QUL/Tarteel and altafsir.com). Files are static JSON per verse, served by jsDelivr from a pinned release.
 * Set NEXT_PUBLIC_TAFSIR_BASE_URL to self-host the `tafsir/` folder instead.
 */
export const tafsirRelease = "v1.2.2";
const defaultBases = [
  `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@${tafsirRelease}/tafsir`,
  `https://fastly.jsdelivr.net/gh/spa5k/tafsir_api@${tafsirRelease}/tafsir`,
  `https://gcore.jsdelivr.net/gh/spa5k/tafsir_api@${tafsirRelease}/tafsir`,
];

export function tafsirBaseUrls(configured = process.env.NEXT_PUBLIC_TAFSIR_BASE_URL) {
  const custom = configured?.trim().replace(/\/+$/, "");
  return custom ? [custom] : defaultBases;
}

export type TafsirEdition = { slug: string; name: string; author: string; language: string; direction: "ltr" | "rtl"; concise?: boolean };

export const tafsirEditions: TafsirEdition[] = [
  { slug: "en-tafsir-al-mukhtasar", name: "Al-Mukhtasar", author: "Tafsir Center for Quranic Studies", language: "English", direction: "ltr", concise: true },
  { slug: "en-tafisr-ibn-kathir", name: "Ibn Kathir (abridged)", author: "Hafiz Ibn Kathir", language: "English", direction: "ltr" },
  { slug: "en-tafsir-maarif-ul-quran", name: "Ma'arif al-Qur'an", author: "Mufti Muhammad Shafi", language: "English", direction: "ltr" },
  { slug: "en-tazkirul-quran", name: "Tazkirul Quran", author: "Maulana Wahiduddin Khan", language: "English", direction: "ltr" },
  { slug: "en-al-jalalayn", name: "Al-Jalalayn", author: "Al-Mahalli & As-Suyuti", language: "English", direction: "ltr", concise: true },
  { slug: "ur-tafseer-ibn-e-kaseer", name: "تفسیر ابن کثیر", author: "Hafiz Ibn Kathir", language: "Urdu", direction: "rtl" },
  { slug: "ur-tafsir-bayan-ul-quran", name: "بیان القرآن", author: "Dr. Israr Ahmad", language: "Urdu", direction: "rtl" },
  { slug: "ur-tazkirul-quran", name: "تذکیر القرآن", author: "Maulana Wahiduddin Khan", language: "Urdu", direction: "rtl" },
  { slug: "ur-tafsir-as-saadi-urdu", name: "تفسیر السعدی", author: "Abd al-Rahman as-Sa'di", language: "Urdu", direction: "rtl" },
  { slug: "ar-tafsir-muyassar", name: "التفسير الميسر", author: "King Fahd Complex", language: "Arabic", direction: "rtl", concise: true },
  { slug: "ar-tafsir-ibn-kathir", name: "تفسير ابن كثير", author: "Hafiz Ibn Kathir", language: "Arabic", direction: "rtl" },
  { slug: "ar-tafsir-as-saadi", name: "تفسير السعدي", author: "Abd al-Rahman as-Sa'di", language: "Arabic", direction: "rtl" },
  { slug: "ar-tafsir-al-jalalayn", name: "تفسير الجلالين", author: "Al-Mahalli & As-Suyuti", language: "Arabic", direction: "rtl", concise: true },
  { slug: "bn-tafsir-ahsanul-bayaan", name: "তাফসীর আহসানুল বায়ান", author: "Bayaan Foundation", language: "Bengali", direction: "ltr" },
  { slug: "bn-tafsir-abu-bakr-zakaria", name: "তাফসীর আবু বকর যাকারিয়া", author: "King Fahd Complex", language: "Bengali", direction: "ltr" },
  { slug: "id-tafsir-as-saadi", name: "Tafsir As-Sa'di", author: "Abd al-Rahman as-Sa'di", language: "Indonesian", direction: "ltr" },
  { slug: "tr-tafsir-ibne-kathir", name: "İbn Kesir Tefsiri", author: "Hafiz Ibn Kathir", language: "Turkish", direction: "ltr" },
  { slug: "fr-tafsir-as-saadi", name: "Tafsir As-Sa'di", author: "Abd al-Rahman as-Sa'di", language: "French", direction: "ltr" },
  { slug: "ru-tafseer-al-saddi", name: "Тафсир ас-Саади", author: "Abd al-Rahman as-Sa'di", language: "Russian", direction: "ltr" },
  { slug: "spanish-mokhtasar", name: "Al-Mukhtasar", author: "Tafsir Center for Quranic Studies", language: "Spanish", direction: "ltr", concise: true },
  { slug: "chinese-mokhtasar", name: "古兰经简明注释", author: "Tafsir Center for Quranic Studies", language: "Chinese", direction: "ltr", concise: true },
];

const byTranslation: Record<QuranTranslationCode, string> = {
  en: "en-tafsir-al-mukhtasar",
  ur: "ur-tafseer-ibn-e-kaseer",
  bn: "bn-tafsir-ahsanul-bayaan",
  id: "id-tafsir-as-saadi",
  tr: "tr-tafsir-ibne-kathir",
  fr: "fr-tafsir-as-saadi",
  es: "spanish-mokhtasar",
  ru: "ru-tafseer-al-saddi",
  sv: "en-tafsir-al-mukhtasar",
  zh: "chinese-mokhtasar",
};

export function isTafsirSlug(value: unknown): value is string {
  return typeof value === "string" && tafsirEditions.some((edition) => edition.slug === value);
}

/** The reader's chosen commentary, or a sensible one for their translation language. */
export function tafsirFor(preferred: string | undefined, translation: QuranTranslationCode) {
  const slug = isTafsirSlug(preferred) ? preferred : byTranslation[translation] ?? tafsirEditions[0].slug;
  return tafsirEditions.find((edition) => edition.slug === slug) ?? tafsirEditions[0];
}

export function tafsirUrls(slug: string, surah: number, verse: number, bases = tafsirBaseUrls()) {
  return bases.map((base) => `${base}/${encodeURIComponent(slug)}/${surah}/${verse}.json`);
}

/** Splits commentary text into paragraphs; the source uses blank lines between them. */
export function tafsirParagraphs(text: string) {
  return text.split(/\n{2,}/).map((paragraph) => paragraph.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
}
