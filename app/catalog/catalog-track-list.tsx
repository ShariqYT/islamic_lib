import { Music2 } from "lucide-react";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import type { CatalogTrackSummary } from "@/lib/catalog/service";

export function CatalogTrackList({ tracks, label = "Published recordings", startIndex = 0 }: { tracks: CatalogTrackSummary[]; label?: string; /** Number of items on earlier pages, so positions continue across pages. */ startIndex?: number }) {
  if (!tracks.length) {
    return <div className="ui-empty"><span className="ui-empty-icon"><Music2 size={24} aria-hidden="true" /></span><h3>No published recordings yet.</h3><p>Reviewed recordings will appear here once they are approved.</p></div>;
  }
  return (
    <TrackList label={label}>
      {tracks.map((track, index) => <li key={track.id}><TrackCard track={track} position={startIndex + index + 1} /></li>)}
    </TrackList>
  );
}

export function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Total listening time for a set of recordings, for example “23 min” or “1 hr 5 min”. */
export function formatListeningTime(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

/** Distinct languages across a set of recordings, in order of first appearance. */
export function collectionLanguages(tracks: { language: string }[]) {
  return [...new Set(tracks.map((track) => track.language).filter(Boolean))];
}

/** “Arabic · English · Urdu +2” — the first few languages, with a count of the rest. */
export function languageSummary(languages: string[], max = 3) {
  return languages.length > max ? `${languages.slice(0, max).join(" · ")} +${languages.length - max}` : languages.join(" · ");
}

export function formatReleaseDate(value?: Date | null) {
  if (!value) return "Release date unavailable";
  return new Date(value).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
