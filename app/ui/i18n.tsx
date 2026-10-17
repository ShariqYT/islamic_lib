"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { en } from "@/lib/i18n/dictionaries/en";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { replaceInterfaceStrings, type TranslationLanguage } from "@/lib/translation/shared";
import { localeDetails, type Locale } from "@/lib/i18n/locales";

type I18nValue = { locale: Locale; t: Dictionary; dir: "ltr" | "rtl"; previewLanguage?: TranslationLanguage; setInterfacePreview?: (strings: string[] | null, target?: TranslationLanguage) => void };
const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  const [preview, setPreview] = useState<{ t: Dictionary; target: TranslationLanguage } | null>(null);
  return <I18nContext.Provider value={{ locale, t: preview?.t ?? dictionary, dir: localeDetails[locale].dir, previewLanguage: preview?.target, setInterfacePreview: (strings, target) => setPreview(strings && target ? { t: replaceInterfaceStrings(strings), target } : null) }}>{children}</I18nContext.Provider>;
}

/** Interface strings for Client Components. Falls back to English outside the provider (tests, previews). */
export function useI18n(): I18nValue {
  return useContext(I18nContext) ?? { locale: "en", t: en, dir: "ltr" };
}
