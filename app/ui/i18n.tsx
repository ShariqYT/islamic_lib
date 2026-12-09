"use client";

import { createContext, useContext, type ReactNode } from "react";
import { en } from "@/lib/i18n/dictionaries/en";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localeDetails, type Locale } from "@/lib/i18n/locales";

type I18nValue = { locale: Locale; t: Dictionary; dir: "ltr" | "rtl" };
const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  return <I18nContext.Provider value={{ locale, t: dictionary, dir: localeDetails[locale].dir }}>{children}</I18nContext.Provider>;
}

/** Interface strings for Client Components. Falls back to English outside the provider (tests, previews). */
export function useI18n(): I18nValue {
  return useContext(I18nContext) ?? { locale: "en", t: en, dir: "ltr" };
}
