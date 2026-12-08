import type { Track } from "../types";

/** Format seconds as m:ss or h:mm:ss. */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Compact number formatting (1200 -> 1.2k). */
export function formatCompact(value: number): string {
  if (value < 1000) return String(value);
  if (value < 1_000_000) return `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  return `${(value / 1_000_000).toFixed(1)}M`;
}

/** Human-readable listening duration from a seconds count. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0 min";
  const total = Math.round(seconds);
  if (total < 60) return `${Math.max(1, total)} sec`;
  const h = Math.floor(total / 3600);
  if (h > 0) {
    const m = Math.round((total % 3600) / 60);
    if (m === 60) return `${h + 1} hr`;
    if (m > 0) return `${h} hr ${m} min`;
    return `${h} hr`;
  }
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m < 5 && s > 0) return `${m} min ${s} sec`;
  return `${Math.max(1, Math.round(total / 60))} min`;
}

/** Normalize text for instant search (strip diacritics, punctuation, collapse whitespace). */
export function normalizeSearchText(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`\-_./\\]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Multi-token instant search matcher across arbitrary text fields. */
export function matchesSearchQuery(
  fields: Array<string | null | undefined>,
  rawQuery: string,
): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;
  const tokens = q.split(" ").filter(Boolean);
  if (tokens.length === 0) return true;
  const combined = fields.map(normalizeSearchText).filter(Boolean).join(" ");
  if (!combined) return false;
  return tokens.every((token) => combined.includes(token));
}

/** Fast multi-field track matcher for instant filtering as the user types. */
export function matchesTrackQuery(track: Track, rawQuery: string): boolean {
  if (!rawQuery.trim()) return true;
  return matchesSearchQuery(
    [
      track.title,
      track.reciter,
      track.album,
      track.genre,
      track.mood,
      track.recordingType,
      track.language,
      track.transliteration,
      track.instrumentation,
      ...(track.moods ?? []),
      track.path,
    ],
    rawQuery,
  );
}

/** Initials for the fallback artwork tile. */
export function initials(track: Pick<Track, "title" | "reciter">): string {
  const source = track.title.trim() || track.reciter.trim() || "?";
  const parts = source.split(/\s+/);
  const first = parts[0] ?? "?";
  const second = parts.length > 1 ? parts[1]! : "";
  return `${first[0] ?? "?"}${second ? second[0] : ""}`.toUpperCase();
}

/** Deterministic color from a string, used for fallback artwork. */
export function hashColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const hue = hash % 360;
  return `hsl(${hue} 55% 45%)`;
}
