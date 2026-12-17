// @vitest-environment jsdom
import { act, createElement } from '../apps/desktop/node_modules/react';
import { createRoot } from '../apps/desktop/node_modules/react-dom/client';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ArtworkStack, stackArtworkTracks } from '../apps/desktop/src/components/ArtworkStack';
import type { Track } from '../apps/desktop/src/types';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const track = (id: string, artworkUrl?: string) => ({ id, title: id, album: 'Album', artworkUrl } as Track);

describe('collection artwork stacks', () => {
  it('uses at most three distinct available covers, falling back to one recording', () => {
    const tracks = [track('a', '/a.jpg'), track('copy', '/a.jpg'), track('none'), track('b', '/b.jpg'), track('c', '/c.jpg'), track('d', '/d.jpg')];
    expect(stackArtworkTracks(tracks).map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(stackArtworkTracks([track('no-art'), track('also-no-art')]).map((t) => t.id)).toEqual(['no-art']);
    expect(stackArtworkTracks([])).toEqual([]);
  });
  it('renders decorative layers and an empty-collection placeholder', async () => {
    const host = document.createElement('div'); document.body.appendChild(host); const root = createRoot(host);
    await act(async () => root.render(createElement(ArtworkStack, { tracks: [track('a', '/a.jpg'), track('b', '/b.jpg')] })));
    expect(host.querySelectorAll('.artwork-stack-layer')).toHaveLength(2);
    expect(host.querySelector('.artwork-stack')?.getAttribute('aria-hidden')).toBe('true');
    await act(async () => root.render(createElement(ArtworkStack, { tracks: [], compact: true })));
    expect(host.querySelector('.artwork-placeholder')).not.toBeNull();
    expect(host.querySelector('.artwork-stack--compact')).not.toBeNull();
    await act(async () => root.unmount()); host.remove();
  });
  it('uses resolved playlist, album, reciter and folder tracks', () => {
    const pages = readFileSync('apps/desktop/src/pages/Pages.tsx', 'utf8');
    expect(pages).toContain('resolveTrackRefs(p.ids, tracks, snapshots)');
    expect(pages).toContain('<ArtworkStack tracks={playlistTracks} />');
    expect(pages).toContain('<ArtworkStack tracks={item.tracks}/>');
    expect(pages).toContain('<ArtworkStack tracks={album.tracks}/>');
    expect(pages).toContain('<ArtworkStack tracks={selectedCollection.tracks}/>');
    expect(pages).toContain('<ArtworkStack tracks={activeTracks} />');
    expect(pages).toContain('<ArtworkStack tracks={folderTracks} compact />');
    expect(pages).toContain('isPathInside(folder, t.path)');
  });
});
