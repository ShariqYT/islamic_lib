import "server-only";
import mongoose, { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { readPrivateObjectBytes } from "@/lib/storage/r2";
import { AuditLogModel } from "@/models/audit-log";
import { SubmissionModel } from "@/models/submission";
import { TrackModel } from "@/models/track";
import { serializeTimedLyrics, transcriptionLanguageFor, transcriptToTimedLines, type Transcript } from "@/lib/lyrics/transcript-format";

export class LyricsGenerationError extends Error {
  constructor(readonly status: 400 | 404 | 409 | 413 | 502 | 503, message: string) {
    super(message);
    this.name = "LyricsGenerationError";
  }
}

/**
 * Any OpenAI-compatible speech-to-text endpoint with word timestamps works, for example
 * OpenAI (`whisper-1`) or Groq (`https://api.groq.com/openai/v1/audio/transcriptions`, `whisper-large-v3`).
 */
export function getTranscriptionConfig() {
  const apiKey = process.env.TRANSCRIPTION_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    url: process.env.TRANSCRIPTION_API_URL?.trim() || "https://api.openai.com/v1/audio/transcriptions",
    model: process.env.TRANSCRIPTION_MODEL?.trim() || "whisper-1",
    maxBytes: Math.max(1, Number(process.env.TRANSCRIPTION_MAX_BYTES) || 25 * 1024 * 1024),
  };
}

const extensionFor: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/flac": "flac", "audio/ogg": "ogg", "audio/wav": "wav", "audio/webm": "webm" };

export async function transcribeStoredAudio(input: { objectKey: string; language?: string; prompt?: string }) {
  const config = getTranscriptionConfig();
  if (!config) throw new LyricsGenerationError(503, "Automatic lyrics need a speech-to-text provider. Set TRANSCRIPTION_API_KEY (and optionally TRANSCRIPTION_API_URL and TRANSCRIPTION_MODEL).");
  const audio = await readPrivateObjectBytes(input.objectKey, config.maxBytes);
  if (audio.tooLarge) throw new LyricsGenerationError(413, `This recording is ${(audio.size / 1_048_576).toFixed(1)} MB; the transcription provider accepts up to ${(config.maxBytes / 1_048_576).toFixed(0)} MB.`);
  const form = new FormData();
  const contentType = audio.contentType.split(";")[0];
  form.append("file", new Blob([new Uint8Array(audio.bytes)], { type: contentType }), `recording.${extensionFor[contentType] ?? "mp3"}`);
  form.append("model", config.model);
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");
  form.append("timestamp_granularities[]", "segment");
  form.append("temperature", "0");
  const language = transcriptionLanguageFor(input.language);
  if (language) form.append("language", language);
  if (input.prompt) form.append("prompt", input.prompt.slice(0, 800));

  let response: Response;
  try {
    response = await fetch(config.url, { method: "POST", headers: { Authorization: `Bearer ${config.apiKey}` }, body: form, signal: AbortSignal.timeout(180_000) });
  } catch {
    throw new LyricsGenerationError(502, "The transcription provider could not be reached. Try again in a moment.");
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new LyricsGenerationError(502, `The transcription provider returned an error${detail?.error?.message ? `: ${detail.error.message}` : ` (${response.status})`}.`);
  }
  const transcript = await response.json() as Transcript;
  const lines = transcriptToTimedLines(transcript);
  if (!lines.length) throw new LyricsGenerationError(409, "No words were recognised in this recording.");
  return { lines, lyrics: serializeTimedLyrics(lines), detectedLanguage: transcript.language ?? null };
}

/** Generates editable timed lyrics for a submission or catalog track (nothing is published by this call). */
export async function generateLyricsDraft(input: { subject: "submissions" | "tracks"; id: string; actorId: string; language?: string }) {
  await connectToDatabase();
  const id = new Types.ObjectId(input.id);
  let objectKey: string | undefined;
  let language = input.language;
  let title = "";
  if (input.subject === "tracks") {
    const track = await TrackModel.findById(id).select("title language status +mediaObjectKey").lean();
    if (!track) throw new LyricsGenerationError(404, "Track not found.");
    objectKey = track.mediaObjectKey;
    language ??= track.language;
    title = track.title;
  } else {
    const submission = await SubmissionModel.findById(id).select("title language status +audioObjectKey").lean();
    if (!submission) throw new LyricsGenerationError(404, "Submission not found.");
    if (submission.status === "REJECTED") throw new LyricsGenerationError(409, "Rejected submissions no longer have audio.");
    objectKey = submission.audioObjectKey;
    language ??= submission.language;
    title = submission.title;
  }
  if (!objectKey) throw new LyricsGenerationError(409, "This recording has no verified audio yet.");
  const result = await transcribeStoredAudio({ objectKey, language, prompt: title });
  await AuditLogModel.create({
    actor: new Types.ObjectId(input.actorId),
    action: "LYRICS_GENERATED",
    subjectType: input.subject === "tracks" ? "Track" : "NasheedSubmission",
    subjectId: id,
    summary: `Synced lyrics draft generated from the recording (${result.lines.length} lines).`,
  });
  return { lyrics: result.lyrics, lineCount: result.lines.length, detectedLanguage: result.detectedLanguage };
}

/**
 * Background job after an upload is verified: when the uploader left the lyrics empty and a provider is
 * configured, fill them with a timed draft for the reviewer to correct. Never overwrites existing lyrics.
 */
export async function autoGenerateSubmissionLyrics(submissionId: string) {
  if (!getTranscriptionConfig()) return { skipped: "not-configured" as const };
  await connectToDatabase();
  const id = new Types.ObjectId(submissionId);
  const submission = await SubmissionModel.findById(id).select("title language status +lyrics +audioObjectKey").lean();
  if (!submission?.audioObjectKey || submission.lyrics?.trim() || !["PENDING", "IN_REVIEW"].includes(submission.status)) return { skipped: "not-needed" as const };
  const verifiedObjectKey = submission.audioObjectKey;
  const result = await transcribeStoredAudio({ objectKey: verifiedObjectKey, language: submission.language, prompt: submission.title });
  const session = await mongoose.startSession();
  let saved = false;
  try {
    await session.withTransaction(async () => {
      const changed = await SubmissionModel.updateOne(
        {
          _id: id,
          status: { $in: ["PENDING", "IN_REVIEW"] },
          audioObjectKey: verifiedObjectKey,
          $or: [{ lyrics: { $exists: false } }, { lyrics: null }, { lyrics: { $regex: /^\s*$/ } }],
        },
        { $set: { lyrics: result.lyrics, lyricsAutoGeneratedAt: new Date() } },
        { session },
      );
      if (!changed.modifiedCount) return;
      saved = true;
      await AuditLogModel.create([{ actor: null, action: "LYRICS_GENERATED", subjectType: "NasheedSubmission", subjectId: id, summary: `Synced lyrics draft generated automatically after upload (${result.lines.length} lines).` }], { session });
    });
  } finally {
    await session.endSession();
  }
  return saved ? { generated: result.lines.length } : { skipped: "not-needed" as const };
}
