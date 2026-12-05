import { useMemo } from "react";
import {
  BarChart3,
  Clock,
  Heart,
  Music,
  Play,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";
import { formatCompact, formatDuration, formatTime } from "../lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";

/** Listening-time and play-count insights derived from the local store. */
export function StatsPage() {
  const tracks = usePlayer((s) => s.tracks);
  const playCounts = usePlayer((s) => s.playCounts);
  const listening = usePlayer((s) => s.listeningSeconds);
  const favorites = usePlayer((s) => s.favorites);

  const stats = useMemo(() => {
    const totalPlays = Object.values(playCounts).reduce((a, b) => a + b, 0);
    const totalSeconds = Object.values(listening).reduce((a, b) => a + b, 0);
    const favoriteIds = new Set(favorites);

    const ranked = tracks
      .map((t): [Track, number, number, boolean] => [
        t,
        playCounts[t.id] ?? 0,
        listening[t.id] ?? 0,
        favoriteIds.has(t.id),
      ])
      .sort((a, b) => b[2] - a[2] || b[1] - a[1]);

    const top = ranked.slice(0, 5);
    const totalDuration = tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
    const completion =
      totalDuration > 0
        ? Math.min(100, Math.round((totalSeconds / totalDuration) * 100))
        : 0;

    const byReciter = new Map<string, number>();
    ranked.forEach(([track, , secs]) => {
      byReciter.set(track.reciter, (byReciter.get(track.reciter) ?? 0) + secs);
    });
    const reciterStats = [...byReciter.entries()]
      .map(([reciter, secs]) => ({ reciter, secs }))
      .sort((a, b) => b.secs - a.secs)
      .slice(0, 5);
    const maxReciter = reciterStats[0]?.secs ?? 1;

    return {
      totalPlays,
      totalSeconds,
      ranked,
      top,
      totalDuration,
      completion,
      reciterStats,
      maxReciter,
      librarySize: tracks.length,
      favoriteCount: favorites.length,
    };
  }, [tracks, playCounts, listening, favorites]);

  const recent = stats.ranked.filter(([, , secs]) => secs > 0).slice(0, 8);
  const maxBar = Math.max(1, ...stats.top.map(([, , secs]) => secs));

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">YOUR LISTENING</span>
          <h1>Insights</h1>
          <p>A quiet record of how you listen, kept entirely on this device.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <span className="stat-icon"><Clock size={18} /></span>
          <span className="eyebrow">TIME LISTENING</span>
          <h3>{formatDuration(stats.totalSeconds)}</h3>
          <p>{formatCompact(stats.totalPlays)} total plays</p>
        </div>
        <div className="stat-tile">
          <span className="stat-icon"><Music size={18} /></span>
          <span className="eyebrow">LIBRARY</span>
          <h3>{stats.librarySize}</h3>
          <p>{stats.favoriteCount} saved to favorites</p>
        </div>
        <div className="stat-tile">
          <span className="stat-icon"><TrendingUp size={18} /></span>
          <span className="eyebrow">COMPLETED</span>
          <h3>{stats.completion}%</h3>
          <p>of library length reached</p>
        </div>
        <div className="stat-tile">
          <span className="stat-icon"><Heart size={18} /></span>
          <span className="eyebrow">MOST PLAYED</span>
          <h3 style={{ fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {stats.top[0] ? stats.top[0][0].title : "—"}
          </h3>
          <p>{stats.top[0] ? `${formatCompact(stats.top[0][1])} plays` : "Nothing yet"}</p>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <span className="eyebrow"><Trophy size={12} /> YOUR TOP RECORDINGS</span>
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
                <div className="top-track-meta">
                  <div>
                    <b>{track.title}</b>
                    <small>{track.reciter}</small>
                  </div>
                  <div className="top-track-bar">
                    <span style={{ width: `${Math.round((secs / maxBar) * 100)}%` }} />
                  </div>
                </div>
                <span className="top-track-time">{formatDuration(secs)}</span>
                <span className="top-track-plays">
                  <Play size={12} fill="currentColor" />
                  {formatCompact(plays)}
                </span>
                {fav && <Heart size={13} style={{ color: "var(--accent)" }} fill="currentColor" />}
              </div>
            ))}
          </div>
        )}
        </CardContent>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
        <section className="stats-panel">
          <div className="section-head">
            <div>
              <span className="eyebrow"><BarChart3 size={12} /> BY VOICE</span>
              <h2>Time per reciter</h2>
            </div>
          </div>
          {stats.reciterStats.length === 0 ? (
            <p style={{ color: "var(--text-3)", fontSize: 12 }}>No listening recorded yet.</p>
          ) : (
            <div className="reciter-bar-list">
              {stats.reciterStats.map((r) => (
                <div className="reciter-bar-row" key={r.reciter}>
                  <span className="reciter-bar-name" title={r.reciter}>{r.reciter}</span>
                  <div className="reciter-bar-track">
                    <span style={{ width: `${Math.round((r.secs / stats.maxReciter) * 100)}%` }} />
                  </div>
                  <span className="reciter-bar-time">{formatDuration(r.secs)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="stats-panel">
          <div className="section-head">
            <div>
              <span className="eyebrow"><Clock size={12} /> SNAPSHOT</span>
              <h2>Recent activity</h2>
            </div>
          </div>
          {recent.length === 0 ? (
            <p style={{ color: "var(--text-3)", fontSize: 12 }}>Your listening history will appear here.</p>
          ) : (
            <div className="recent-list">
              {recent.map(([track, plays, secs]) => (
                <div className="recent-row" key={track.id}>
                  <div>
                    <b>{track.title}</b>
                    <small>{track.reciter} · {formatTime(secs)}</small>
                  </div>
                  <span className="plays">{formatCompact(plays)} plays</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
