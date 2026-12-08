import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  Clock,
  Disc3,
  Heart,
  Library,
  Play,
  Mic2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";
import { offlineSnapshots, offlineTracks, snapshotToTrack } from "../lib/library";
import { formatCompact, formatDuration, formatTime } from "../lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Artwork } from "../components/Artwork";

/** Listening-time and play-count insights derived from the local store. */
export function StatsPage() {
  const navigate = useNavigate();
  const allTracks = usePlayer((s) => s.tracks);
  const snapshots = usePlayer((s) => s.trackSnapshots);
  // Insights stay offline-only; online streams are a catalog concern.
  const tracks = useMemo(() => offlineTracks(allTracks), [allTracks]);
  // Recordings whose folder was removed or streamed online still count toward
  // your history — resolved from live tracks and persisted snapshots.
  const offline = useMemo(() => {
    const liveIds = new Set(allTracks.map((track) => track.id));
    const missing = [
      ...offlineSnapshots(snapshots),
      ...Object.values(snapshots),
    ]
      .filter((snap, idx, arr) => !liveIds.has(snap.id) && arr.findIndex((x) => x.id === snap.id) === idx)
      .map(snapshotToTrack);
    return [...allTracks, ...missing];
  }, [allTracks, snapshots]);
  const playCounts = usePlayer((s) => s.playCounts);
  const listening = usePlayer((s) => s.listeningSeconds);
  const favorites = usePlayer((s) => s.favorites);
  const play = usePlayer((s) => s.play);
  const setPage = usePlayer((s) => s.setPage);

  const stats = useMemo(() => {
    const knownIds = new Set(offline.map((t) => t.id));
    const favoriteIds = new Set(favorites.filter((id) => knownIds.has(id)));

    const ranked = offline
      .map((t): [Track, number, number, boolean] => {
        const plays = playCounts[t.id] ?? 0;
        const rawSecs = listening[t.id] ?? 0;
        const effectiveSecs =
          rawSecs > 0
            ? rawSecs
            : plays > 0
              ? Math.min(Math.max(t.duration || 180, 30), plays * 45)
              : 0;
        return [t, plays, effectiveSecs, favoriteIds.has(t.id)];
      })
      .sort((a, b) => b[2] - a[2] || b[1] - a[1]);

    const totalPlays = ranked.reduce((acc, [, plays]) => acc + plays, 0);
    const totalSeconds = ranked.reduce((acc, [, , secs]) => acc + secs, 0);

    const top = ranked.filter(([, plays, secs]) => secs > 0 || plays > 0).slice(0, 5);
    const totalDuration = offline.reduce((sum, t) => sum + (t.duration || 0), 0);
    const completion =
      totalDuration > 0
        ? Math.min(100, Math.round((totalSeconds / totalDuration) * 100))
        : 0;
    const avgSession =
      totalPlays > 0
        ? Math.round(totalSeconds / totalPlays)
        : totalSeconds > 0
          ? totalSeconds
          : 0;

    const groupBy = (key: (t: Track) => string) => {
      const map = new Map<string, number>();
      ranked.forEach(([track, , secs]) => {
        if (!secs) return;
        const label = key(track);
        if (!label) return;
        map.set(label, (map.get(label) ?? 0) + secs);
      });
      return [...map.entries()]
        .map(([name, secs]) => ({ name, secs }))
        .sort((a, b) => b.secs - a.secs)
        .slice(0, 5);
    };
    const reciterStats = groupBy((t) => t.reciter);
    const albumStats = groupBy((t) => t.album);
    const maxReciter = reciterStats[0]?.secs ?? 1;
    const maxAlbum = albumStats[0]?.secs ?? 1;

    return {
      totalPlays,
      totalSeconds,
      ranked,
      top,
      completion,
      avgSession,
      reciterStats,
      albumStats,
      maxReciter,
      maxAlbum,
      librarySize: tracks.length || allTracks.length,
      favoriteCount: favoriteIds.size,
    };
  }, [offline, tracks.length, allTracks.length, playCounts, listening, favorites]);

  const recent = stats.ranked.filter(([, plays, secs]) => secs > 0 || plays > 0).slice(0, 8);
  const maxBar = Math.max(1, ...stats.top.map(([, , secs]) => secs));
  const circumference = 2 * Math.PI * 52;
  const dashOffset = circumference * (1 - stats.completion / 100);
  const isEmpty = stats.totalPlays === 0 && stats.totalSeconds === 0;

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">YOUR LISTENING</span>
          <h1>Insights</h1>
          <p>A quiet record of how you listen, kept entirely on this device.</p>
        </div>
      </div>

      {/* hero: total time + exploration ring */}
      <div className="stats-hero">
        <div className="stats-hero-copy">
          <span className="eyebrow"><Clock size={12} aria-hidden /> TIME LISTENING</span>
          <h2 className="stats-hero-number">{formatDuration(stats.totalSeconds)}</h2>
          <p className="stats-hero-sub">
            {formatCompact(stats.totalPlays)} plays across {stats.librarySize} recordings
            {stats.favoriteCount > 0 ? <> · <b>{stats.favoriteCount}</b> favorited</> : null}
          </p>
          <div className="stats-hero-chips">
            <span><TrendingUp size={12} aria-hidden /> Avg session {formatTime(stats.avgSession)}</span>
            <span><Mic2 size={12} aria-hidden /> {stats.reciterStats[0]?.name ?? "No favorite voice yet"}</span>
          </div>
          {isEmpty && (
            <button className="btn btn-accent stats-hero-cta" onClick={() => { setPage("library"); navigate("/library"); }}>
              <Library size={15} aria-hidden /> Start listening
            </button>
          )}
        </div>
        <div
          className="stats-ring-wrap"
          role="img"
          aria-label={`Library explored ${stats.completion} percent`}
        >
          <svg viewBox="0 0 132 132" width="148" height="148" aria-hidden>
            <defs>
              <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.65" />
                <stop offset="100%" stopColor="var(--accent)" />
              </linearGradient>
            </defs>
            <circle cx="66" cy="66" r="52" fill="none" stroke="var(--surface-3)" strokeWidth="11" />
            <circle
              cx="66" cy="66" r="52" fill="none"
              stroke="url(#ring-grad)"
              strokeWidth="11" strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 66 66)"
              className="stats-ring-bar"
            />
          </svg>
          <div className="stats-ring-center">
            <b>{stats.completion}%</b>
            <span>explored</span>
          </div>
        </div>
      </div>

      {/* top recordings */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <span className="eyebrow"><Trophy size={12} aria-hidden /> YOUR TOP RECORDINGS</span>
          <CardTitle className="text-lg">Most listened</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
        {stats.top.length === 0 ? (
          <div className="empty-state">
            <div className="empty-glyph"><BarChart3 size={22} /></div>
            <h2>No listening yet</h2>
            <p>Play a recording to start building your insights.</p>
          </div>
        ) : (
          <div className="top-track-list">
            {stats.top.map(([track, plays, secs, fav], i) => (
              <div className="top-track-row" key={track.id}>
                <span className="top-rank">{String(i + 1).padStart(2, "0")}</span>
                <div className="top-track-art">
                  <Artwork track={track} size="small" className="top-art" />
                  <button
                    className="row-play"
                    onClick={() => play(track.id)}
                    aria-label={`Play ${track.title}`}
                  >
                    <Play size={15} fill="currentColor" />
                  </button>
                </div>
                <div className="top-track-meta">
                  <b>{track.title}</b>
                  <small>{track.reciter}</small>
                  <div className="top-track-bar">
                    <span style={{ width: `${Math.round((secs / maxBar) * 100)}%` }} />
                  </div>
                </div>
                <div className="top-track-stats">
                  <span className="top-track-plays">
                    <Play size={10} fill="currentColor" aria-hidden />
                    {formatCompact(plays)} plays
                  </span>
                  <b>{formatDuration(secs)}</b>
                </div>
                <Heart
                  size={13}
                  className={fav ? "top-track-fav" : "top-track-fav is-placeholder"}
                  fill={fav ? "currentColor" : "none"}
                  aria-hidden
                />
              </div>
            ))}
          </div>
        )}
        </CardContent>
      </Card>

      {/* three lenses: voice / album / recent */}
      <div className="stats-triptych">
        <section className="stats-panel">
          <div className="section-head">
            <div>
              <span className="eyebrow"><BarChart3 size={12} aria-hidden /> BY VOICE</span>
              <h2>Time per reciter</h2>
            </div>
          </div>
          {stats.reciterStats.length === 0 ? (
            <p style={{ color: "var(--text-3)", fontSize: 12 }}>No listening recorded yet.</p>
          ) : (
            <div className="reciter-bar-list">
              {stats.reciterStats.map((r) => (
                <div className="bar-row" key={r.name}>
                  <div className="bar-row-head">
                    <span className="reciter-bar-name" title={r.name}>{r.name}</span>
                    <span className="reciter-bar-time">{formatDuration(r.secs)}</span>
                  </div>
                  <div className="reciter-bar-track">
                    <span style={{ width: `${Math.round((r.secs / stats.maxReciter) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="stats-panel">
          <div className="section-head">
            <div>
              <span className="eyebrow"><Disc3 size={12} aria-hidden /> BY ALBUM</span>
              <h2>Albums you live in</h2>
            </div>
          </div>
          {stats.albumStats.length === 0 ? (
            <p style={{ color: "var(--text-3)", fontSize: 12 }}>Your album mix will appear here.</p>
          ) : (
            <div className="reciter-bar-list">
              {stats.albumStats.map((r) => (
                <div className="bar-row" key={r.name}>
                  <div className="bar-row-head">
                    <span className="reciter-bar-name" title={r.name}>{r.name}</span>
                    <span className="reciter-bar-time">{formatDuration(r.secs)}</span>
                  </div>
                  <div className="reciter-bar-track">
                    <span style={{ width: `${Math.round((r.secs / stats.maxAlbum) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="stats-panel">
          <div className="section-head">
            <div>
              <span className="eyebrow"><Clock size={12} aria-hidden /> SNAPSHOT</span>
              <h2>Recent activity</h2>
            </div>
          </div>
          {recent.length === 0 ? (
            <p style={{ color: "var(--text-3)", fontSize: 12 }}>Your listening history will appear here.</p>
          ) : (
            <div className="recent-list">
              {recent.map(([track, plays, secs]) => (
                <div className="recent-row" key={track.id}>
                  <div className="top-track-art recent-art">
                    <Artwork track={track} size="small" />
                    <button className="row-play" onClick={() => play(track.id)} aria-label={`Play ${track.title}`}>
                      <Play size={14} fill="currentColor" />
                    </button>
                  </div>
                  <div className="recent-meta">
                    <b>{track.title}</b>
                    <small>{track.reciter} · {formatTime(secs)}</small>
                  </div>
                  <span className="recent-plays">{formatCompact(plays)} plays</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
