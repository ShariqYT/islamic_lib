import { en, type DictionaryShape } from "@/lib/i18n/dictionaries/en";
import { ur } from "@/lib/i18n/dictionaries/ur";
import { ar } from "@/lib/i18n/dictionaries/ar";
import { hi } from "@/lib/i18n/dictionaries/hi";
import { bn } from "@/lib/i18n/dictionaries/bn";
import { id } from "@/lib/i18n/dictionaries/id";
import { tr } from "@/lib/i18n/dictionaries/tr";
import { fr } from "@/lib/i18n/dictionaries/fr";
import { es } from "@/lib/i18n/dictionaries/es";
import { zh } from "@/lib/i18n/dictionaries/zh";
import type { Locale } from "@/lib/i18n/locales";

/** Same keys as the English dictionary, with any string values (so translations type-check for completeness). */
type Strings<T> = { [K in keyof T]: T[K] extends string ? string : Strings<T[K]> };
export type Dictionary = Strings<DictionaryShape>;

export const dictionaries: Record<Locale, Dictionary> = { en, hi, bn, ur, ar, id, tr, fr, es, zh };
