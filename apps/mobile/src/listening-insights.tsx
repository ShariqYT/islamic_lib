import { audioTitle } from './audio-title';
import { convertFileSrc } from '@tauri-apps/api/core';
import { BarChart3, Clock3, Disc3, Heart, Library, Mic2, Play, TrendingUp, Trophy } from 'lucide-react';
import { formatCompact, formatDuration, formatTime } from '../../desktop/src/lib/format';
import { Artwork } from './artwork';
import { buildInsights } from './insights-model';
import type { ListeningStat } from './listening-stats';
import type { LocalRecording } from './library';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

function Rankings({ title, eyebrow, icon: Icon, rows, empty }: { title: string; eyebrow: string; icon: typeof Mic2; rows: { name: string; seconds: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((row) => row.seconds));
  return <section className="mobile-stats-panel"><p className="eyebrow"><Icon size={12}/>{eyebrow}</p><h2>{title}</h2>{rows.length ? <div className="mobile-stats-bars">{rows.map((row) => <div key={row.name} className="mobile-stats-bar"><div><span title={row.name}>{row.name}</span><small>{formatDuration(row.seconds)}</small></div><i><b style={{ width: `${Math.round(row.seconds / max * 100)}%` }}/></i></div>)}</div> : <p className="footnote">{empty}</p>}</section>;
}

export function ListeningInsights({ stats, library, onPlay, onBrowse }: { stats: ListeningStat[]; library: LocalRecording[]; onPlay: (id: string) => void; onBrowse: () => void }) {
  const data = buildInsights(stats, library);
  const localById = new Map(library.map((item) => [item.id, item]));
  const max = Math.max(1, ...data.top.map((item) => item.seconds));
  const ring = 2 * Math.PI * 52;
  const cover = (item: ListeningStat) => { const local = localById.get(item.id); return <Artwork file={local?.blob} localSource={local?.artworkPath ? convertFileSrc(local.artworkPath) : null}/>; };
  return <LocalizedTree language={useMobileLanguage()}><section className="mobile-insights" aria-label="Listening insights">
    <div className="mobile-stats-hero"><div className="mobile-stats-hero-copy"><p className="eyebrow"><Clock3 size={12}/> TIME LISTENING</p><h2>{formatDuration(data.seconds)}</h2><p>{formatCompact(data.plays)} plays · {library.length} recordings in your library{data.favorites > 0 ? ` · ${data.favorites} favorited` : ''}</p><div className="mobile-stats-chips"><span><TrendingUp size={13}/> Time per play {data.plays ? formatTime(data.average) : '—'}</span><span><Mic2 size={13}/> {data.reciters[0]?.name || 'No favorite voice yet'}</span></div>{data.plays === 0 && data.seconds === 0 && <button className="mobile-stats-start" onClick={onBrowse}><Library size={16}/> Start listening</button>}</div><div className="mobile-stats-ring" role="img" aria-label={`Library explored ${data.completion} percent`}><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="52" fill="none" stroke="var(--surface-3)" strokeWidth="11"/><circle cx="66" cy="66" r="52" fill="none" stroke="var(--accent)" strokeWidth="11" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - data.completion / 100)} transform="rotate(-90 66 66)"/></svg><div><strong>{data.completion}%</strong><span>EXPLORED</span></div></div></div>
    <section className="mobile-stats-panel mobile-stats-top"><p className="eyebrow"><Trophy size={12}/> YOUR TOP RECORDINGS</p><h2>Most listened</h2>{data.top.length ? <div>{data.top.map((item, index) => { const local = localById.get(item.id); return <button className="mobile-stats-track" key={item.id} onClick={() => onPlay(item.id)} aria-label={`Play ${audioTitle(item.title)}`}><span className="mobile-stats-rank">{String(index + 1).padStart(2, '0')}</span>{cover(item)}<span className="mobile-stats-meta"><strong>{audioTitle(local?.title || item.title)}</strong><small>{local?.artist || item.artist || 'On this device'}</small><i><b style={{ width: `${Math.round(item.seconds / max * 100)}%` }}/></i></span><span className="mobile-stats-track-time"><small><Play size={10}/> {formatCompact(item.plays)} plays</small><strong>{formatDuration(item.seconds)}</strong></span>{local?.favorite && <Heart size={14} fill="currentColor" className="mobile-stats-favorite"/>}</button>; })}</div> : <div className="mobile-stats-empty"><BarChart3 size={23}/><strong>No listening yet</strong><p>Play a recording to start building your insights.</p></div>}</section>
    <div className="mobile-stats-panels"><Rankings title="Time per reciter" eyebrow="BY VOICE" icon={BarChart3} rows={data.reciters} empty="No listening recorded yet."/><Rankings title="Albums you live in" eyebrow="BY ALBUM" icon={Disc3} rows={data.albums} empty="Your album mix will appear here."/><section className="mobile-stats-panel"><p className="eyebrow"><Clock3 size={12}/> SNAPSHOT</p><h2>Recent activity</h2>{data.recent.length ? <div>{data.recent.map((item) => { const local = localById.get(item.id); return <button className="mobile-stats-recent" key={item.id} onClick={() => onPlay(item.id)} aria-label={`Play ${audioTitle(item.title)}`}>{cover(item)}<span><strong>{audioTitle(local?.title || item.title)}</strong><small>{local?.artist || item.artist || 'On this device'} · {formatTime(item.seconds)}</small></span><small>{formatCompact(item.plays)} plays</small></button>; })}</div> : <p className="footnote">Your listening history will appear here.</p>}</section></div>
  </section></LocalizedTree>;
}
