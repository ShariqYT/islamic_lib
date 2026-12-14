import type { ListeningStat } from './listening-stats';
import type { LocalRecording } from './library';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

function duration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : minutes ? `${minutes}m` : `${safe}s`;
}

function Rankings({ title, rows }: { title: string; rows: { name: string; seconds: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.seconds));
  return <LocalizedTree language={useMobileLanguage()}><section className="insight-ranking"><h3>{title}</h3>{rows.length ? rows.map((row) => <div key={row.name} className="insight-ranking-row"><div><span>{row.name}</span><small>{duration(row.seconds)}</small></div><i><b style={{ width: `${Math.max(3, Math.round(row.seconds / max * 100))}%` }}/></i></div>) : <p className="footnote">No listening recorded yet.</p>}</section></LocalizedTree>;
}

export function ListeningInsights({ stats, sessions, library, onPlay }: { stats: ListeningStat[]; sessions: number[]; library: LocalRecording[]; onPlay: (id: string) => void }) {
  const plays = stats.reduce((sum, item) => sum + item.plays, 0);
  const seconds = stats.reduce((sum, item) => sum + item.seconds, 0);
  const averageSession = sessions.length ? sessions.reduce((sum, length) => sum + length, 0) / sessions.length : 0;
  const playedIds = new Set(stats.filter((item) => item.plays > 0 || item.seconds > 0).map((item) => item.id));
  const top = [...stats].sort((a, b) => b.seconds - a.seconds || b.plays - a.plays).filter((item) => item.seconds > 0 || item.plays > 0).slice(0, 5);
  const aggregate = (key: 'artist' | 'album') => {
    const totals = new Map<string, number>();
    for (const item of stats) {
      const name = item[key]?.trim();
      if (name && item.seconds > 0) totals.set(name, (totals.get(name) ?? 0) + item.seconds);
    }
    return [...totals].map(([name, time]) => ({ name, seconds: time })).sort((a, b) => b.seconds - a.seconds).slice(0, 5);
  };
  const recent = [...stats].filter((item) => item.lastPlayed > 0).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 8);
  const completion = library.length ? Math.round(library.filter((item) => playedIds.has(item.id)).length / library.length * 100) : 0;
  const localFavorites = library.filter((item) => item.favorite).length;

  return <LocalizedTree language={useMobileLanguage()}><section className="full-listening-insights" aria-label="Detailed listening insights">
    <header className="section-head"><div><p className="eyebrow">YOUR LISTENING</p><h2>Overview</h2></div><span>{completion}% of your local library explored</span></header>
    <div className="insight-summary"><div><small>Listening time</small><strong>{duration(seconds)}</strong></div><div><small>Plays</small><strong>{plays.toLocaleString()}</strong></div><div><small>Average session</small><strong>{sessions.length ? duration(averageSession) : '—'}</strong></div><div><small>Favorites</small><strong>{localFavorites}</strong></div></div>
    <div className="insight-rankings"><Rankings title="Time by reciter" rows={aggregate('artist')}/><Rankings title="Time by album" rows={aggregate('album')}/></div>
    <section className="insight-top"><h3>Most listened recordings</h3>{top.length ? top.map((item, index) => <button className="insight-track" key={item.id} onClick={() => onPlay(item.id)}><b>{String(index + 1).padStart(2, '0')}</b><span><strong>{item.title}</strong><small>{item.artist || 'IslamicLib'}{item.plays ? ` · ${item.plays} plays` : ''}</small></span><small>{duration(item.seconds)}</small></button>) : <p className="footnote">Play a recording to start building your insights.</p>}</section>
    <section className="insight-top"><h3>Recently played</h3>{recent.length ? recent.map((item) => <button className="insight-track" key={item.id} onClick={() => onPlay(item.id)}><span><strong>{item.title}</strong><small>{item.artist || 'IslamicLib'} · {new Date(item.lastPlayed).toLocaleDateString()}</small></span></button>) : <p className="footnote">Recently played recordings will appear here.</p>}</section>
  </section></LocalizedTree>;
}
