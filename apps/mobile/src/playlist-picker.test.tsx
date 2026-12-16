// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { PlaylistPicker } from './playlist-picker';

let root: Root;
beforeEach(() => { (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true; document.body.innerHTML = '<div class="app"><div id="root"></div></div>'; root = createRoot(document.getElementById('root')!); });
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; });
const playlist = { id: 'one', name: 'Favorites', trackIds: ['a'], createdAt: 1 };
describe('playlist picker', () => {
  it('allows choosing a playlist for the selected recordings', async () => {
    const onSelect = vi.fn().mockResolvedValue(undefined); const onClose = vi.fn();
    await act(async () => root.render(<PlaylistPicker playlists={[playlist]} count={2} onClose={onClose} onSelect={onSelect} onCreate={vi.fn()}/>));
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('2 recordings selected');
    expect(document.querySelector<HTMLElement>('.app')?.inert).toBe(true);
    await act(async () => document.querySelector<HTMLButtonElement>('.playlist-picker-list button')!.click());
    expect(onSelect).toHaveBeenCalledWith('one'); expect(onClose).toHaveBeenCalled();
  });
  it('creates a playlist and keeps the dialog open if saving fails', async () => {
    const onCreate = vi.fn().mockRejectedValueOnce(new Error('storage')); const onClose = vi.fn();
    await act(async () => root.render(<PlaylistPicker playlists={[]} count={1} onClose={onClose} onSelect={vi.fn()} onCreate={onCreate}/>));
    expect(document.querySelector('.playlist-picker-list')?.textContent).toContain('Create a playlist');
    const input = document.querySelector<HTMLInputElement>('#new-playlist-picker')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Morning'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => document.querySelector<HTMLFormElement>('.playlist-picker form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(onCreate).toHaveBeenCalledWith('Morning'); expect(onClose).not.toHaveBeenCalled();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not save');
  });
});
