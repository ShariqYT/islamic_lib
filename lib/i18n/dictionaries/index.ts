import { en, type DictionaryShape } from "@/lib/i18n/dictionaries/en";

type Strings<T> = { [K in keyof T]: T[K] extends string ? string : Strings<T[K]> };
export type Dictionary = Strings<DictionaryShape>;
export const dictionaries: { en: Dictionary } = { en };
