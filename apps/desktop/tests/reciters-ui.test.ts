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
async function mount(tracks: Track[], play = vi.fn(), pageIntent: {kind: 'reciter'; value: string} | null = null) {
  usePlayer.setState({ page: 'reciters', powerMode: 'power-saver', pageIntent, tracks, favorites: [], selection: [], play });
  container = document.createElement('div'); document.body.appendChild(container);
  await act(async () => { root = createRoot(container); root.render(React.createElement(Pages, { onImportFolder: vi.fn() })); });
  return play;
}
describe('desktop reciters', () => {
  it('shows untagged collections honestly and preserves search, playback and track actions', async () => {
    const play = await mount([track('Alpha'), track('Beta'), track('Online', { source: 'online' })]);
    expect(container.querySelectorAll('.reciter-collection-card')).toHaveLength(1);
    expect(container.querySelector('.reciter-collection-card .collection-morph-surface')).toBeTruthy();
    expect(container.textContent).toContain('Recordings without artist tags');
    expect(container.textContent).not.toContain('1 albums');
    const search = container.querySelector<HTMLInputElement>('.album-toolbar input')!;
    await act(async () => inputValue(search, 'Alpha'));
    await act(async () => container.querySelector<HTMLButtonElement>('.reciter-collection-card')!.click());
    expect(container.textContent).toContain('Recordings without a reciter or artist tag');
    expect(container.querySelector('.album-detail-hero .collection-morph-surface')).toBeTruthy();
    expect(container.querySelector('.reciters-detail')?.className).toContain('no-albums');
    expect(container.querySelector('[aria-label="Add to favorites"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Add Alpha to queue"]')).toBeTruthy();
    await click('Play collection'); expect(play).toHaveBeenLastCalledWith('Alpha', ['Alpha', 'Beta']);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    await click('Shuffle'); expect(play).toHaveBeenLastCalledWith('Beta', ['Beta', 'Alpha']);
    const detailSearch = container.querySelector<HTMLInputElement>('.album-toolbar input')!;
    await act(async () => inputValue(detailSearch, 'Beta'));
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(1);
    await act(async () => container.querySelector<HTMLElement>('.list-row-enhanced')!.click());
    expect(play).toHaveBeenLastCalledWith('Beta', ['Beta']);
    await act(async () => inputValue(detailSearch, 'missing'));
    expect(container.textContent).toContain('No matching recordings');
    await click('Clear search'); expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(2);
    await click('All reciters'); expect(container.querySelector<HTMLInputElement>('.album-toolbar input')?.value).toBe('Alpha');
  });
  it('opens artist deep links without mixing in online-only recordings', async () => {
    await mount([track('One', { reciter: 'Artist', album: 'Album' }), track('Two', { reciter: 'Artist', source: 'online' })], vi.fn(), { kind: 'reciter', value: 'Artist' });
    expect(container.querySelector('.album-detail-copy h2')?.textContent).toBe('Artist');
    expect(container.querySelector('.reciters-detail')?.className).toContain('has-albums');
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(1);
    expect(usePlayer.getState().pageIntent).toBeNull();
  });
});
