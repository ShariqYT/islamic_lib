import "server-only";
import { validTranslations, type TranslationLanguage } from "./shared";

const GOOGLE_TRANSLATE_ENDPOINT = "https://translation.googleapis.com/language/translate/v2";

export class TranslationError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function translationConfigured() {
  return Boolean(process.env.GOOGLE_TRANSLATE_API_KEY?.trim());
}

function googleLanguageCode(language: string | undefined) {
  if (!language) return undefined;
  // The app's `zh` locale is specifically Simplified Chinese.
  return language === "zh" ? "zh-CN" : language;
}

/** Google returns translatedText HTML-escaped, even when the request format is plain text. */
function decodeGoogleText(value: string) {
  return value.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (entity, token: string) => {
    const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
    if (!token.startsWith("#")) return named[token.toLowerCase()] ?? entity;
    const codePoint = token[1]?.toLowerCase() === "x" ? Number.parseInt(token.slice(2), 16) : Number.parseInt(token.slice(1), 10);
    if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) return entity;
    return String.fromCodePoint(codePoint);
  });
}

/** Server-only Google Cloud Translation v2 call. Never send the API key to the browser. */
export async function translateBatch(
  strings: string[],
  target: TranslationLanguage,
  source?: string,
): Promise<string[]> {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY?.trim();
  if (!key) throw new TranslationError(503, "Google Cloud Translation is not configured. Original lyrics and provided translations remain available.");

  const url = new URL(GOOGLE_TRANSLATE_ENDPOINT);
  const requestBody = {
    q: strings,
    target: googleLanguageCode(target),
    ...(source ? { source: googleLanguageCode(source) } : {}),
    format: "text",
  };

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(requestBody),
    });
  } catch {
    throw new TranslationError(502, "Google Translate could not be reached. Please try again later.");
  }
  if (!response.ok) {
    throw new TranslationError(502, "Google Translation is unavailable or its quota was reached. Try again later.");
  }

  const reader = response.body?.getReader();
  if (!reader) throw new TranslationError(502, "Google Translate returned an empty response.");
  let size = 0;
  let text = "";
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 160_000) {
      await reader.cancel();
      throw new TranslationError(502, "Google Translate returned a response that was too large.");
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();

  try {
    const payload = JSON.parse(text) as { data?: { translations?: Array<{ translatedText?: unknown }> } };
    const translations = payload.data?.translations;
    if (!Array.isArray(translations)) throw new Error("missing translations");
    const result = translations.map((item) => {
      if (typeof item?.translatedText !== "string") throw new Error("invalid translation");
      return decodeGoogleText(item.translatedText);
    });
    if (!validTranslations(strings, result)) throw new Error("invalid shape or placeholders");
    return result;
  } catch {
    throw new TranslationError(502, "Google returned an incomplete translation. The original text is unchanged; please retry.");
  }
}
