import Link from "next/link";
import { TrackActions } from "@/app/explore/track-actions";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import type { CatalogTrackSummary } from "@/lib/catalog/service";

export function CatalogTrackList({ tracks, label = "Published recordings" }: { tracks: CatalogTrackSummary[]; label?: string }) {
  if (!tracks.length) return <p className="library-empty">There are no published recordings here yet.</p>;
  return (
    <div className="catalog-track-list" aria-label={label}>
      {tracks.map((track, index) => <article className="catalog-track" key={track.id}>
        <span className="catalog-track-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        {track.artworkUrl ? <CatalogArtwork src={track.artworkUrl} title={track.title} className="catalog-track-artwork" /> : <span className="catalog-track-artwork catalog-track-artwork-empty" aria-hidden="true">♫</span>}
        <div className="catalog-track-info">
          <h2><Link href={`/tracks/${track.slug}`}>{track.title}</Link></h2>
          <p><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link> · {track.language}
            {track.album && <> · <Link href={`/albums/${track.album.slug}`}>{track.album.title}</Link></>}
          </p>
        </div>
        <span className="track-meta">{formatDuration(track.durationSeconds)}</span>
        <TrackActions track={track} />
      </article>)}
    </div>
  );
}

export function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatReleaseDate(value?: Date | null) {
  if (!value) return "Release date unavailable";
  return new Date(value).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
