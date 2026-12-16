import type { LocalRecording } from './library';
import type { ListeningStat } from './listening-stats';

/** Match desktop's time-per-play and top-five ranking, using only locally recorded activity. */
export function buildInsights(stats: ListeningStat[], library: LocalRecording[]) {
  const byId = new Map(library.map((item) => [item.id, item]));
  const ranked = [...stats].sort((a, b) => b.seconds - a.seconds || b.plays - a.plays);
  const plays = ranked.reduce((total, item) => total + item.plays, 0);
  const seconds = ranked.reduce((total, item) => total + item.seconds, 0);
  const played = new Set(ranked.filter((item) => item.plays > 0 || item.seconds > 0).map((item) => item.id));
  const explored = library.filter((item) => played.has(item.id)).length;
  const aggregate = (key: 'artist' | 'album') => {
    const totals = new Map<string, number>();
    for (const item of ranked) {
      const name = (byId.get(item.id)?.[key] || item[key])?.trim();
      if (name && item.seconds > 0) totals.set(name, (totals.get(name) ?? 0) + item.seconds);
    }
    return [...totals].map(([name, seconds]) => ({ name, seconds })).sort((a, b) => b.seconds - a.seconds).slice(0, 5);
  };
  return { plays, seconds, average: plays ? Math.round(seconds / plays) : 0, completion: library.length ? Math.round(explored / library.length * 100) : 0, favorites: library.filter((item) => item.favorite).length, top: ranked.filter((item) => item.seconds > 0 || item.plays > 0).slice(0, 5), reciters: aggregate('artist'), albums: aggregate('album'), recent: [...ranked].filter((item) => item.lastPlayed > 0).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 8) };
}
