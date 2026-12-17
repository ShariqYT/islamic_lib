import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Pages } from '../src/pages/Pages';
import { usePlayer } from '../src/stores/player';
import type { Track } from '../src/types';
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const track = (id: string, fields: Partial<Track> = {}): Track => ({ id, title: id, reciter: 'On this device', album: 'Local files', duration: 60, source: 'local', palette: 'blue', mark: id, ...fields });
const initial = usePlayer.getState();
let root: Root; let container: HTMLDivElement;
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); usePlayer.setState(initial, true); vi.restoreAllMocks(); });
function inputValue(input: HTMLInputElement, value: string) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); }
async function click(label: string) { const button = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label); expect(button, label).toBeTruthy(); await act(async () => button!.click()); }
async function mount(tracks: Track[], favorites: string[]) {
  const play = vi.fn(); usePlayer.setState({ page: 'favorites', powerMode: 'power-saver', tracks, favorites, trackSnapshots: {}, selection: [], play });
  container = document.createElement('div'); document.body.appendChild(container);
  await act(async () => { root = createRoot(container); root.render(React.createElement(Pages, { onImportFolder: vi.fn() })); });
  return play;
}
describe('desktop favorites', () => {
  it('offers an actionable empty collection', async () => {
    await mount([], []);
    expect(container.textContent).toContain('No favorites yet');
    expect(container.querySelector<HTMLButtonElement>('.favorites-hero .btn-primary')?.disabled).toBe(true);
    await click('Browse recordings'); expect(usePlayer.getState().page).toBe('library');
  });
  it('searches and plays in context while full-collection actions ignore the filter', async () => {
    const play = await mount([track('Alpha'), track('Beta', { duration: 120 }), track('Online', { source: 'online' })], ['Alpha', 'Beta', 'Online']);
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(2);
    expect(container.querySelector('.favorites-page')?.className).toContain('no-reciters');
    expect(container.textContent).toContain('3:00 total');
    expect(container.querySelector('[aria-label="Remove from favorites"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Add Alpha to queue"]')).toBeTruthy();
    await click('Play all'); expect(play).toHaveBeenLastCalledWith('Alpha', ['Alpha', 'Beta']);
    vi.spyOn(Math, 'random').mockReturnValue(0); await click('Shuffle'); expect(play).toHaveBeenLastCalledWith('Beta', ['Beta', 'Alpha']);
    const search = container.querySelector<HTMLInputElement>('.album-toolbar input')!;
    await act(async () => inputValue(search, 'Beta'));
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(1);
    await click('Play all'); expect(play).toHaveBeenLastCalledWith('Alpha', ['Alpha', 'Beta']);
    await act(async () => container.querySelector<HTMLElement>('.list-row-enhanced')!.click()); expect(play).toHaveBeenLastCalledWith('Beta', ['Beta']);
    await act(async () => inputValue(search, 'not found'));
    expect(container.textContent).toContain('No matching favorites');
    await click('Clear search'); expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(2);
  });
  it('keeps missing favorites visible but skips them in collection playback', async () => {
    const play = await mount([track('Missing', { fileMissing: true }), track('Available')], ['Missing', 'Available']);
    expect(container.textContent).toContain('1 missing from library');
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(2);
    await click('Play all'); expect(play).toHaveBeenCalledWith('Available', ['Available']);
  });
});
