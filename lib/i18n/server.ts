import { dictionaries, type Dictionary } from "@/lib/i18n/dictionaries";

/** The current request's dictionary, usable from any Server Component without prop drilling. */
export async function getDictionary(): Promise<Dictionary> {
  return dictionaries.en;
}
