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
describe('desktop albums', () => {
  it('opens an untagged collection, keeps album search, filters tracks and plays the right queue', async () => {
    const play = vi.fn();
    usePlayer.setState({ page: 'albums', powerMode: 'power-saver', pageIntent: null, tracks: [track('Alpha'), track('Beta'), track('Online', { source: 'online' })], favorites: [], selection: [], play });
    container = document.createElement('div'); document.body.appendChild(container);
    await act(async () => { root = createRoot(container); root.render(React.createElement(Pages, { onImportFolder: vi.fn() })); });
    expect(container.querySelectorAll('.album-collection-card')).toHaveLength(1);
    expect(container.querySelector('.album-collection-card .collection-morph-surface')).toBeTruthy();
    expect(container.textContent).toContain('UNTAGGED COLLECTION');
    expect(container.textContent).toContain('2 recordings');
    const search = container.querySelector<HTMLInputElement>('.album-toolbar input')!;
    await act(async () => inputValue(search, 'Alpha'));
    expect(container.querySelectorAll('.album-collection-card')).toHaveLength(1);
    await act(async () => container.querySelector<HTMLButtonElement>('.album-collection-card')!.click());
    expect(container.textContent).toContain('Recordings without an album tag');
    expect(container.querySelector('.album-detail-hero .collection-morph-surface')).toBeTruthy();
    expect(container.querySelector('.albums-detail')?.className).toContain('no-reciters');
    await click('Play collection');
    expect(play).toHaveBeenLastCalledWith('Alpha', ['Alpha', 'Beta']);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    await click('Shuffle');
    expect(play).toHaveBeenLastCalledWith('Beta', ['Beta', 'Alpha']);
    const detailSearch = container.querySelector<HTMLInputElement>('.album-toolbar input')!;
    await act(async () => inputValue(detailSearch, 'Beta'));
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(1);
    await act(async () => container.querySelector<HTMLElement>('.list-row-enhanced')!.click());
    expect(play).toHaveBeenLastCalledWith('Beta', ['Beta']);
    await act(async () => inputValue(detailSearch, 'nothing'));
    expect(container.textContent).toContain('No matching recordings');
    await click('Clear search');
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(2);
    await click('All albums');
    expect(container.querySelector<HTMLInputElement>('.album-toolbar input')?.value).toBe('Alpha');
  });
});
