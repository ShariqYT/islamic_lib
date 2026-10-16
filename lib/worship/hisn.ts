import { z } from "zod";
const entry = z.object({
  ID: z.number().int(), ARABIC_TEXT: z.string().max(30000),
  LANGUAGE_ARABIC_TRANSLATED_TEXT: z.string().max(30000).default(""),
  TRANSLATED_TEXT: z.string().max(30000).default(""),
  REPEAT: z.number().int().min(0).max(10000).default(1),
  AUDIO: z.string().default(""),
});
export const hisnResponseSchema = z.record(z.string(), z.array(entry).max(100));
export type HisnEntry = z.infer<typeof entry>;
export function safeHisnAudio(value: string) {
  try {
    const url = new URL(value);
    return (url.hostname === "www.hisnmuslim.com" || url.hostname === "hisnmuslim.com") && /^\/audio\/ar\/[\w.-]+\.mp3$/.test(url.pathname)
      ? `https://www.hisnmuslim.com${url.pathname}` : null;
  } catch { return null; }
}
