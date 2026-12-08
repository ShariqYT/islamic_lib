/**
 * Listening stats — AsyncStorage-backed, mirrors what the Kotlin app kept
 * in SharedPreferences (listening seconds per track, play counts).
 * Shape: { listening: {id: seconds}, plays: {id: n}, meta: {id: {title, artist}} }
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'fl.stats';

export interface StatsShape {
  listening: Record<string, number>;
  plays: Record<string, number>;
  meta: Record<string, { title: string; artist: string }>;
}

export async function loadRaw(): Promise<StatsShape> {
  const parsed = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
  return {
    listening: parsed?.listening ?? {},
    plays: parsed?.plays ?? {},
    meta: parsed?.meta ?? {},
  };
}

// Serialize read-modify-write operations so a completion and a timer tick
// cannot overwrite each other.
let pendingWrite: Promise<void> = Promise.resolve();
function updateStats(update: (raw: StatsShape) => void): Promise<void> {
  const operation = pendingWrite.then(async () => {
    const raw = await loadRaw();
    update(raw);
    await AsyncStorage.setItem(KEY, JSON.stringify(raw));
  });
  pendingWrite = operation.catch(() => {});
  return operation;
}

export async function addListenSeconds(track: { id: string; title: string; artist: string }, seconds: number): Promise<void> {
  if (seconds <= 0) return;
  return updateStats(raw => {
    raw.listening[track.id] = (raw.listening[track.id] ?? 0) + seconds;
    raw.meta[track.id] = { title: track.title, artist: track.artist };
  });
}

export async function addPlay(track: { id: string; title: string; artist: string }): Promise<void> {
  return updateStats(raw => {
    raw.plays[track.id] = (raw.plays[track.id] ?? 0) + 1;
    raw.meta[track.id] = { title: track.title, artist: track.artist };
  });
}

export interface StatsSummary {
  totalSeconds: number;
  totalPlays: number;
  top: { id: string; title: string; artist: string; secs: number; plays: number }[];
}

export async function summarize(): Promise<StatsSummary> {
  const raw = await loadRaw();
  const totalSeconds = Object.values(raw.listening).reduce((a, b) => a + b, 0);
  const totalPlays = Object.values(raw.plays).reduce((a, b) => a + b, 0);
  const top = Object.entries(raw.listening)
    .map(([id, secs]) => ({
      id,
      title: raw.meta[id]?.title ?? 'Unknown',
      artist: raw.meta[id]?.artist ?? '',
      secs,
      plays: raw.plays[id] ?? 0,
    }))
    .sort((a, b) => b.secs - a.secs)
    .slice(0, 5);
  return { totalSeconds, totalPlays, top };
}
