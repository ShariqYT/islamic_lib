"use client";

import { CheckCircle2 } from "lucide-react";
import { TrackCard, TrackList, formatTrackDuration } from "@/app/ui/track-card";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import type { PlayerTrack } from "@/lib/player/types";

export type HistoryEntry = {
  id: string;
  playedAt: string;
  secondsPlayed: number;
  completed: boolean;
  track: PlayerTrack & { album?: { title: string; slug: string } | null };
};

type Group = { key: string; label: string; entries: HistoryEntry[] };

function dayKey(date: Date, timeZone?: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function groupEntries(entries: HistoryEntry[], now: number, timeZone?: string): Group[] {
  const today = dayKey(new Date(now), timeZone);
  const yesterday = dayKey(new Date(now - 86_400_000), timeZone);
  const groups: Group[] = [];
  for (const entry of entries) {
    const date = new Date(entry.playedAt);
    const key = dayKey(date, timeZone);
    const label = key === today
      ? "Today"
      : key === yesterday
        ? "Yesterday"
        : new Intl.DateTimeFormat("en", { timeZone, weekday: "long", month: "long", day: "numeric", year: key.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric" }).format(date);
    const group = groups.at(-1);
    if (group?.key === key) group.entries.push(entry);
    else groups.push({ key, label, entries: [entry] });
  }
  return groups;
}

export function HistoryList({ entries, serverNow }: { entries: HistoryEntry[]; serverNow: number }) {
  const hydrated = useHydrated();
  // Server and hydration renders use UTC; after hydration the listener's local time zone is used.
  const timeZone = hydrated ? undefined : "UTC";
  const now = useNow(serverNow);
  const groups = groupEntries(entries, now, timeZone);
  const timeFormatter = new Intl.DateTimeFormat("en", { timeZone, hour: "numeric", minute: "2-digit" });

  return (
    <div className="history-groups">
      {groups.map((group) => (
        <section className="history-group" key={group.key} aria-labelledby={`history-day-${group.key}`}>
          <h3 className="history-day" id={`history-day-${group.key}`}>{group.label}<span>{group.entries.length} {group.entries.length === 1 ? "play" : "plays"}</span></h3>
          <TrackList label={`Played ${group.label}`}>
            {group.entries.map((entry) => {
              const duration = Math.max(1, entry.track.durationSeconds);
              const percent = entry.completed ? 100 : Math.min(100, Math.round((entry.secondsPlayed / duration) * 100));
              return (
                <li key={entry.id}>
                  <TrackCard
                    track={entry.track}
                    detail={<time dateTime={entry.playedAt}>{timeFormatter.format(new Date(entry.playedAt))}</time>}
                    meta={entry.completed
                      ? <span className="ui-badge" data-tone="success"><CheckCircle2 size={13} aria-hidden="true" /> Completed</span>
                      : <span className="tc-progress">
                        <small>{formatTrackDuration(entry.secondsPlayed)} of {formatTrackDuration(entry.track.durationSeconds)}</small>
                        <span className="tc-progress-track" role="progressbar" aria-label="Listened" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span className="tc-progress-fill" style={{ width: `${percent}%` }} /></span>
                      </span>}
                  />
                </li>
              );
            })}
          </TrackList>
        </section>
      ))}
    </div>
  );
}
