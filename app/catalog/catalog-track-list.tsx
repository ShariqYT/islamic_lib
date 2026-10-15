import { Music2 } from "lucide-react";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import type { CatalogTrackSummary } from "@/lib/catalog/service";

export function CatalogTrackList({ tracks, label = "Published recordings" }: { tracks: CatalogTrackSummary[]; label?: string }) {
  if (!tracks.length) {
    return <div className="ui-empty"><span className="ui-empty-icon"><Music2 size={24} aria-hidden="true" /></span><h3>No published recordings yet.</h3><p>Reviewed recordings will appear here once they are approved.</p></div>;
  }
  return (
    <TrackList label={label}>
      {tracks.map((track, index) => <li key={track.id}><TrackCard track={track} position={index + 1} /></li>)}
    </TrackList>
  );
}

export function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatReleaseDate(value?: Date | null) {
  if (!value) return "Release date unavailable";
  return new Date(value).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
