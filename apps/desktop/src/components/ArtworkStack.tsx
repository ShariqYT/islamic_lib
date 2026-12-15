import type { Track } from "../types";
import { Artwork, ArtworkPlaceholder } from "./Artwork";

/** Prefer distinct covers, without repeating the universal fallback for every track. */
export function stackArtworkTracks(tracks: readonly Track[]): Track[] {
  const seen = new Set<string>();
  const covers: Track[] = [];
  for (const track of tracks) {
    const src = track.artworkUrl?.trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    covers.push(track);
    if (covers.length === 3) break;
  }
  return covers.length ? covers : tracks.slice(0, 1);
}

/** Decorative: collection name and size are provided by the surrounding card. */
export function ArtworkStack({ tracks, compact = false }: { tracks: readonly Track[]; compact?: boolean }) {
  const covers = stackArtworkTracks(tracks);
  return (
    <div className={`artwork-stack${compact ? " artwork-stack--compact" : ""}`} aria-hidden="true">
      {covers.length ? covers.map((track, index) => (
        <div className={`artwork-stack-layer artwork-stack-layer--${index}`} key={`${track.id}:${track.artworkUrl ?? "fallback"}`}>
          <Artwork track={track} />
        </div>
      )) : <div className="artwork-stack-layer artwork-stack-layer--0"><ArtworkPlaceholder /></div>}
    </div>
  );
}
