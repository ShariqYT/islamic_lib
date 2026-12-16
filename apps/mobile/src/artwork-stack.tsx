import { convertFileSrc } from '@tauri-apps/api/core';
import { ListMusic } from 'lucide-react';
import { Artwork } from './artwork';
import type { LocalRecording } from './library';

/** Show up to three actual recordings, preserving their supplied order. */
export function ArtworkStack({ tracks }: { tracks: LocalRecording[] }) {
  const visible = tracks.slice(0, 3);
  return <span className={`artwork-stack artwork-stack-${visible.length}`} aria-hidden="true">
    {visible.length ? visible.map((track, index) => <span className={`artwork-stack-layer artwork-stack-layer-${index}`} key={`${track.id}-${index}`}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/></span>) : <span className="artwork-stack-empty"><ListMusic size={30}/></span>}
  </span>;
}
