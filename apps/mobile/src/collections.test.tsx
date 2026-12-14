// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', () => ({ convertFileSrc: (path: string) => path, invoke: vi.fn() }));
import { Collections } from './collections';
let root: ReturnType<typeof createRoot>;
const tracks = [{ id: 'a', name: 'One', title: 'One', artist: 'Reciter', album: 'Album', favorite: true, size: 10, type: 'audio/mp3', addedAt: 1 }];
beforeEach(() => { (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true; document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!); });
afterEach(async () => { await act(async () => root.unmount()); });
it('opens a dedicated album and offers its recordings', async () => {
  await act(async () => root.render(<Collections kind="albums" tracks={tracks} recent={[]} playlists={[]} onPlay={() => {}} onQueue={() => {}} onFavorite={() => {}} onPlaylist={() => {}} onAddToPlaylist={() => {}}/>));
  expect(document.querySelector('.collection-group')?.textContent).toContain('Album');
  await act(async () => document.querySelector<HTMLButtonElement>('.collection-group')!.click());
  expect(document.querySelector('.collection-recordings')?.textContent).toContain('One');
});
it('shows recently played in its saved order', async () => {
  await act(async () => root.render(<Collections kind="recent" tracks={tracks} recent={['a']} playlists={[]} onPlay={() => {}} onQueue={() => {}} onFavorite={() => {}} onPlaylist={() => {}} onAddToPlaylist={() => {}}/>));
  expect(document.querySelector('.collection-recordings')?.textContent).toContain('One');
});

it('returns from a selected collection on Android back', async () => {
  await act(async () => root.render(<Collections kind="reciters" tracks={tracks} recent={[]} playlists={[]} onPlay={() => {}} onQueue={() => {}} onFavorite={() => {}} onPlaylist={() => {}} onAddToPlaylist={() => {}}/>));
  await act(async () => document.querySelector<HTMLButtonElement>('.collection-group')!.click());
  const event = new Event('islamiclib-back', { cancelable: true });
  await act(async () => { window.dispatchEvent(event); });
  expect(event.defaultPrevented).toBe(true);
  expect(document.querySelector('.collection-group')?.textContent).toContain('Reciter');
});
it('opens a specific album from the listening room and can return to all albums', async () => {
  await act(async () => root.render(<Collections kind="albums" initialGroup="Album" tracks={tracks} recent={[]} playlists={[]} onPlay={() => {}} onQueue={() => {}} onFavorite={() => {}} onPlaylist={() => {}} onAddToPlaylist={() => {}}/>));
  expect(document.querySelector('.collection-recordings')?.textContent).toContain('One');
  await act(async () => document.querySelector<HTMLButtonElement>('.collection-page .back')!.click());
  expect(document.querySelector('.collection-group')?.textContent).toContain('Album');
});
