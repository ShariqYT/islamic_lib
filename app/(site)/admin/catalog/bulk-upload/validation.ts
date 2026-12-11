import { serializeLyricsWithWordTimes, wordTimingError, type LyricWordTimes } from "@/lib/lyrics/editor";

export const audioTypes: Record<string, string> = { aac: "audio/aac", flac: "audio/flac", m4a: "audio/mp4", mp4: "audio/mp4", mp3: "audio/mpeg", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", webm: "audio/webm" };

type Recording = { id: string; title: string; artist: string; language: string; lyrics?: string; lyricLineTimes?: Array<number | undefined>; lyricWordTimes?: LyricWordTimes; translation: string; translationLanguage: string; file: { name: string; size: number }; artwork?: { name: string; type: string; size: number } };
const artworkExtensions: Record<string, string[]> = { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"], "image/webp": [".webp"] };

export function validateRecording(row: Recording, defaultLanguage: string, rows: Recording[]): string[] {
  const issues: string[] = [];
  if (!row.title.trim()) issues.push("Enter a title.");
  if (!row.artist.trim()) issues.push("Enter an artist.");
  if (!row.language && !defaultLanguage) issues.push("Choose a recording language for this item or select a default recording language above.");
  if (row.translation.trim() && !row.translationLanguage) issues.push("Choose a translation language under optional details.");
  const timingError = wordTimingError(row.lyrics ?? "", row.lyricLineTimes ?? [], row.lyricWordTimes ?? []);
  if (timingError) issues.push(timingError);
  if (row.lyrics && serializeLyricsWithWordTimes(row.lyrics, row.lyricLineTimes ?? [], row.lyricWordTimes ?? []).trim().length > 20_000) issues.push("Lyrics including captured timestamps must be at most 20,000 characters. Shorten the lyrics or use estimated timing.");
  const extension = row.file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!audioTypes[extension]) issues.push("Choose a supported audio format (AAC, FLAC, M4A, MP4, MP3, OGG, OGA, OPUS, WAV or WEBM).");
  if (row.file.size < 8192 || row.file.size > 100 * 1024 * 1024) issues.push("Audio must be between 8 KB and 100 MB.");
  if (row.artwork && (!artworkExtensions[row.artwork.type]?.some(ext => row.artwork!.name.toLowerCase().endsWith(ext)) || row.artwork.size < 8 || row.artwork.size > 5 * 1024 * 1024)) issues.push("Artwork must be a JPEG, PNG or WebP image with a matching filename, between 8 bytes and 5 MB.");
  if (row.title.trim() && row.artist.trim() && rows.some(other => other.id !== row.id && other.title.trim().toLowerCase() === row.title.trim().toLowerCase() && other.artist.trim().toLowerCase() === row.artist.trim().toLowerCase())) issues.push("Another recording in this batch has the same title and artist.");
  return issues;
}
