import { ListMusic } from 'lucide-react';
import { Artwork } from './artwork';
import type { DiscoveryTrack } from './discovery';

/** Covers are taken from actual recordings; an empty collection gets a neutral icon. */
export function CatalogCoverStack({ tracks }: { tracks: DiscoveryTrack[] }) {
  const covers = tracks.slice(0, 3);
  return <span className={`artwork-stack artwork-stack-${covers.length}`} aria-hidden="true">{covers.length ? covers.map((track, index) => <span className={`artwork-stack-layer artwork-stack-layer-${index}`} key={`${track.id}-${index}`}><Artwork url={track.artworkUrl}/></span>) : <span className="artwork-stack-empty"><ListMusic size={30}/></span>}</span>;
}
