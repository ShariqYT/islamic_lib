export function safeCallbackPath(value: FormDataEntryValue | string | string[] | null | undefined, fallbackPath = "/library") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallbackPath;
  try {
    const target = new URL(value, "https://islamiclib.invalid");
    return target.origin === "https://islamiclib.invalid" ? `${target.pathname}${target.search}${target.hash}` : fallbackPath;
  } catch {
    return fallbackPath;
  }
}
