import { interfaceText, replaceInterfaceStrings, validTranslations } from "@/lib/translation/shared";

/** Builds a complete draft locale and refuses truncated strings or broken placeholders. */
export function firstPassDictionary(strings: readonly string[]) {
  const values = [...strings];
  const actualCount = values.length;
  if (!validTranslations(interfaceText, values)) {
    throw new Error(`First-pass locale expected ${interfaceText.length} complete strings, received ${actualCount}; strings must be non-empty and preserve placeholders.`);
  }
  return replaceInterfaceStrings(values);
}
