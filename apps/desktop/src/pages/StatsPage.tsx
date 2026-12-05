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
    const listenedSeconds = totalSeconds;
    const completion =
      totalDuration > 0
        ? Math.min(100, Math.round((listenedSeconds / totalDuration) * 100))
        : 0;

    // Distribution by reciter.
    const byReciter = new Map<string, number>();
    for (const [, , secs] of ranked) {
      const track = ranked.find((r) => r[2] === secs)![0];
      byReciter.set(
        track.reciter,
        (byReciter.get(track.reciter) ?? 0) + secs,
      );
    }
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
      <div className="page-heading">
        <div>
          <span className="overline">YOUR LISTENING</span>
          <h1>Insights</h1>
          <p>A quiet record of how you listen, kept entirely on this device.</p>
        </div>
      </div>

      <div className="stats-hero-grid">
        <StatCard
          icon={<Clock size={20} />}
          eyebrow="TIME LISTENING"
          title={formatDuration(stats.totalSeconds)}
          sub={`${formatCompact(stats.totalPlays)} total plays`}
        />
        <StatCard
          icon={<Music size={20} />}
          eyebrow="LIBRARY"
          title={`${stats.librarySize} recordings`}
          sub={`${stats.favoriteCount} saved to favorites`}
        />
        <StatCard
          icon={<TrendingUp size={20} />}
          eyebrow="COMPLETED"
          title={`${stats.completion}%`}
          sub="of library length reached"
        />
        <StatCard
          icon={<Heart size={20} />}
          eyebrow="MOST PLAYED"
          title={stats.top[0] ? stats.top[0][0].title : "—"}
          sub={
            stats.top[0]
              ? `${formatCompact(stats.top[0][1])} plays`
              : "Nothing yet"
          }
        />
      </div>

      <section className="stats-panel">
        <div className="section-heading">
          <div>
            <span className="overline">
              <Trophy size={12} /> YOUR TOP RECORDINGS
            </span>
            <h2>Most listened</h2>
          </div>
        </div>
        {stats.top.length === 0 ? (
          <div className="empty-state">
            <div className="empty-glyph">
              <BarChart3 size={22} />
            </div>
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
                    <span
                      style={{
                        width: `${Math.round((secs / maxBar) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
                <span className="top-track-time">
                  {formatDuration(secs)}
                </span>
                <span className="top-track-plays">
                  <Play size={12} fill="currentColor" />
                  {formatCompact(plays)}
                </span>
                {fav && <Heart size={13} className="top-track-fav" fill="currentColor" />}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="stats-two-col">
        <section className="stats-panel">
          <div className="section-heading">
            <div>
              <span className="overline">
                <BarChart3 size={12} /> BY VOICE
              </span>
              <h2>Time per reciter</h2>
            </div>
          </div>
          {stats.reciterStats.length === 0 ? (
            <p className="stats-muted">No listening recorded yet.</p>
          ) : (
            <div className="reciter-bar-list">
              {stats.reciterStats.map((r) => (
                <div className="reciter-bar-row" key={r.reciter}>
                  <span className="reciter-bar-name" title={r.reciter}>
                    {r.reciter}
                  </span>
                  <div className="reciter-bar-track">
                    <span
                      style={{
                        width: `${Math.round((r.secs / stats.maxReciter) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="reciter-bar-time">
                    {formatDuration(r.secs)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="stats-panel">
          <div className="section-heading">
            <div>
              <span className="overline">
                <Clock size={12} /> SNAPSHOT
              </span>
              <h2>Recent activity</h2>
            </div>
          </div>
          {recent.length === 0 ? (
            <p className="stats-muted">Your listening history will appear here.</p>
          ) : (
            <div className="recent-activity-list">
              {recent.map(([track, plays, secs]) => (
                <div className="recent-activity-row" key={track.id}>
                  <div>
                    <b>{track.title}</b>
                    <small>
                      {track.reciter} · {formatTime(secs)}
                    </small>
                  </div>
                  <span className="recent-activity-plays">
                    {formatCompact(plays)} plays
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function StatCard({
  icon,
  eyebrow,
  title,
  sub,
}: {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  sub: string;
}) {
  return (
    <article className="stat-card">
      <span className="stat-card-icon">{icon}</span>
      <span className="overline">{eyebrow}</span>
      <h3>{title}</h3>
      <p>{sub}</p>
    </article>
  );
}
