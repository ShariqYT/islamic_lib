import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Pages } from '../src/pages/Pages';
import { usePlayer } from '../src/stores/player';
import type { Track } from '../src/types';
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const track = (id: string, fields: Partial<Track> = {}): Track => ({ id, title: id, reciter: 'On this device', album: 'Local files', duration: 60, source: 'local', palette: 'blue', mark: id, ...fields });
let root: Root; let container: HTMLDivElement;
const initial = usePlayer.getState();
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); usePlayer.setState(initial, true); vi.restoreAllMocks(); });
function inputValue(input: HTMLInputElement, value: string) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); }
async function click(label: string) { const button = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label); expect(button, label).toBeTruthy(); await act(async () => button!.click()); }
async function mount(playlists: {id: string; name: string; ids: string[]}[], tracks: Track[], play = vi.fn()) {
  usePlayer.setState({ page: 'playlists', powerMode: 'power-saver', playlists, tracks, trackSnapshots: {}, favorites: [], selection: [], play });
  container = document.createElement('div'); document.body.appendChild(container);
  await act(async () => { root = createRoot(container); root.render(React.createElement(Pages, { onImportFolder: vi.fn() })); });
  return play;
}
describe('desktop playlists', () => {
  it('hides library on the overview and opens the picker only after creating a playlist', async () => {
    await mount([], [track('Alpha'), track('Beta')]);
    expect(container.textContent).toContain('Create your first playlist');
    expect(container.textContent).not.toContain('Library recordings');
    expect(container.querySelector('.track-table-enhanced')).toBeNull();
    const input = container.querySelector<HTMLInputElement>('[aria-label="New playlist name"]')!;
    await act(async () => inputValue(input, '  My mix  '));
    await act(async () => container.querySelector<HTMLFormElement>('.new-playlist')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(usePlayer.getState().playlists).toHaveLength(1);
    expect(container.querySelector('.album-detail-copy h2')?.textContent).toBe('My mix');
    expect(container.querySelector('.album-detail-hero .collection-morph-surface')).toBeTruthy();
    expect(container.textContent).toContain('Library recordings');
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Add Alpha to this playlist"]')!.click());
    expect(usePlayer.getState().playlists[0]?.ids).toEqual(['Alpha']);
    expect(container.querySelector('[aria-label="Add Alpha to this playlist"]')).toBeNull();
    expect(container.querySelector('[aria-label="Remove Alpha from this playlist"]')).toBeTruthy();
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Remove Alpha from this playlist"]')!.click());
    expect(usePlayer.getState().playlists[0]?.ids).toEqual([]);
    expect(usePlayer.getState().tracks.map((t) => t.id)).toEqual(['Alpha', 'Beta']);
    await click('All playlists');
    expect(container.textContent).not.toContain('Library recordings');
    expect(container.querySelector('.playlist-card .collection-morph-surface')).toBeTruthy();
    expect(container.querySelector('.track-table-enhanced')).toBeNull();
  });
  it('adds to the selected playlist, preserves filtered playback context and manages rename/delete safely', async () => {
    const play = await mount([{ id: 'p1', name: 'First', ids: [] }, { id: 'p2', name: 'Second', ids: ['Alpha'] }], [track('Alpha'), track('Beta'), track('Online', { source: 'online' })]);
    expect(container.textContent).not.toContain('Library recordings');
    const second = [...container.querySelectorAll<HTMLButtonElement>('.playlist-card')].find((b) => b.textContent?.includes('Second'))!;
    await act(async () => second.click());
    expect(container.textContent).not.toContain('Library recordings');
    await click('Add recordings'); expect(container.textContent).toContain('Library recordings');
    expect(container.querySelector('[aria-label="Add Online to this playlist"]')).toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Add Beta to this playlist"]')!.click());
    expect(usePlayer.getState().playlists.map((p) => p.ids)).toEqual([[], ['Alpha', 'Beta']]);
    await click('Hide library'); expect(container.textContent).not.toContain('Library recordings');
    const search = container.querySelector<HTMLInputElement>('.album-toolbar input')!;
    await act(async () => inputValue(search, 'Beta'));
    expect(container.querySelectorAll('.playlist-track-table .list-row-enhanced')).toHaveLength(1);
    await act(async () => container.querySelector<HTMLElement>('.playlist-track-table .list-row-enhanced')!.click());
    expect(play).toHaveBeenLastCalledWith('Beta', ['Alpha', 'Beta']);
    await click('Play playlist'); expect(play).toHaveBeenLastCalledWith('Alpha', ['Alpha', 'Beta']);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    await click('Shuffle'); expect(play).toHaveBeenLastCalledWith('Beta', ['Beta', 'Alpha']);
    await click('Rename');
    const rename = container.querySelector<HTMLInputElement>('[aria-label="Rename playlist"]')!;
    await act(async () => inputValue(rename, 'New name'));
    await act(async () => container.querySelector<HTMLFormElement>('.playlist-inline-action')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(usePlayer.getState().playlists[1]?.name).toBe('New name');
    await click('Delete'); expect(container.textContent).toContain('Recordings stay in your library.');
    await click('Cancel'); expect(usePlayer.getState().playlists).toHaveLength(2);
    await click('Delete'); await click('Delete playlist');
    expect(usePlayer.getState().playlists.map((p) => p.id)).toEqual(['p1']);
    expect(usePlayer.getState().tracks).toHaveLength(3);
    expect(container.textContent).not.toContain('Library recordings');
  });
  it('keeps online and saved snapshot entries in the playlist while the picker searches beyond 25', async () => {
    const many = Array.from({ length: 30 }, (_, i) => track(`Track ${String(i).padStart(2, '0')}`));
    await mount([{ id: 'p', name: 'Mixed', ids: ['Online', 'Archived'] }], [...many, track('Online', { source: 'online' })]);
    await act(async () => usePlayer.setState({ trackSnapshots: { Archived: { id: 'Archived', title: 'Archived', reciter: 'Artist', album: 'Album', duration: 40, palette: 'blue', mark: 'A', source: 'local' } } }));
    await act(async () => container.querySelector<HTMLButtonElement>('.playlist-card')!.click());
    expect(container.querySelectorAll('.playlist-track-table .list-row-enhanced')).toHaveLength(2);
    expect(container.textContent).toContain('Not in library');
    await click('Add recordings');
    expect(container.textContent).toContain('25 of 30 shown');
    const search = container.querySelector<HTMLInputElement>('#playlist-library-picker input[type="search"]')!;
    await act(async () => inputValue(search, 'Track 29'));
    expect(container.querySelector('[aria-label="Add Track 29 to this playlist"]')).toBeTruthy();
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Add Track 29 to this playlist"]')!.click());
    expect(usePlayer.getState().playlists[0]?.ids).toEqual(['Online', 'Archived', 'Track 29']);
  });

});
