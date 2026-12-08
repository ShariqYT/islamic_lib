import { createHash } from "node:crypto";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/require-permission";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { apiErrorResponse } from "@/lib/api/errors";
import { getPublishedTrackBySlug } from "@/lib/catalog/service";
import { languageTag } from "@/lib/i18n/language";
import { interfaceText, lyricsText, translationBatches, translationLanguage, type TranslationLanguage } from "@/lib/translation/shared";
import { translateBatch, translationConfigured, TranslationError } from "@/lib/translation/provider";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
const schema = z.object({ scope: z.enum(["interface", "lyrics"]), target: z.string().refine((value) => Boolean(translationLanguage(value))), slug: z.string().max(250).optional(), batch: z.number().int().min(0).max(100), revision: z.string().length(64).optional() }).strict();
const headers = { "Cache-Control": "private, no-store" };
const configuredBatchLimit = Number(process.env.GOOGLE_TRANSLATE_BATCHES_PER_HOUR);
const userBatchLimit = Number.isInteger(configuredBatchLimit) && configuredBatchLimit > 0 ? Math.min(configuredBatchLimit, 60) : 30;
export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    if (!translationConfigured()) throw new TranslationError(503, "Google Cloud Translation is not configured. Original lyrics and provided translations remain available.");
    // This endpoint accepts selectors only, never arbitrary prompts or page/user content.
    const reader = request.body?.getReader();
    if (!reader) throw new TranslationError(400, "Missing translation request.");
    let bytes = 0, bodyText = ""; const decoder = new TextDecoder();
    while (true) {
      const part = await reader.read(); if (part.done) break;
      bytes += part.value.length;
      if (bytes > 2048) { await reader.cancel(); throw new TranslationError(413, "Translation request too large."); }
      bodyText += decoder.decode(part.value, { stream: true });
    }
    bodyText += decoder.decode();
    const parsed = schema.safeParse(JSON.parse(bodyText));
    if (!parsed.success) throw new TranslationError(400, "Invalid translation request.");
    const body = parsed.data;
    const allowed = await consumeAuthAttempt({ purpose: "translation", email: user.id, request, limit: userBatchLimit, windowSeconds: 3600 });
    if (!allowed) throw new TranslationError(429, "Translation limit reached. Try again later.");
    let strings = interfaceText;
    let sourceLanguage: string | undefined = "en";
    if (body.scope === "lyrics") {
      if (!body.slug) throw new TranslationError(400, "Choose a recording first.");
      const track = await getPublishedTrackBySlug(body.slug);
      if (!track?.lyrics) throw new TranslationError(404, "Published lyrics are not available.");
      strings = lyricsText(track.lyrics);
      sourceLanguage = languageTag(track.lyrics.language);
    }
    if (!strings.length || strings.some((text) => text.length > 10000) || strings.join("").length > 100000) throw new TranslationError(413, "No translatable text, or the recording is too long.");
    const revision = createHash("sha256").update(JSON.stringify(strings)).digest("hex");
    if ((body.batch > 0 || body.revision) && body.revision !== revision) throw new TranslationError(409, "The source changed. Start the translation again.");
    const batches = translationBatches(strings);
    if (!batches[body.batch]) throw new TranslationError(400, "Unknown translation batch.");
    const lines = await translateBatch(batches[body.batch], body.target as TranslationLanguage, sourceLanguage);
    return Response.json({ lines, revision, totalBatches: batches.length, generated: true }, { headers });
  } catch (error) {
    if (error instanceof TranslationError) return Response.json({ error: error.message }, { status: error.status, headers });
    if (error instanceof SyntaxError) return Response.json({ error: "Invalid request JSON." }, { status: 400, headers });
    return apiErrorResponse(error, "Translation is temporarily unavailable.");
  }
}
