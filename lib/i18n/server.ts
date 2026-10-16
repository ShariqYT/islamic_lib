import { lang } from "next/root-params";
import { dictionaries, type Dictionary } from "@/lib/i18n/dictionaries";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/locales";

/** The interface language of the current request (from the root [lang] segment). */
export async function getLocale(): Promise<Locale> {
  const value = await lang().catch(() => defaultLocale);
  return isLocale(value) ? value : defaultLocale;
}

/** The current request's dictionary, usable from any Server Component without prop drilling. */
export async function getDictionary(): Promise<Dictionary> {
  return dictionaries[await getLocale()];
}
