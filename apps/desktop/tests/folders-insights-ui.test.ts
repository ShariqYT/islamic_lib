import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
const native = vi.hoisted(() => ({ value: false }));
vi.mock('../src/services/adapters', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/adapters')>();
  return { ...actual, get isNativeDesktop() { return native.value; } };
});
import { Pages } from '../src/pages/Pages';
import { StatsPage } from '../src/pages/StatsPage';
import { usePlayer } from '../src/stores/player';
import type { Track } from '../src/types';
import { snapshotOf } from '../src/lib/library';
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const track = (id: string, fields: Partial<Track> = {}): Track => ({ id, title: id, reciter: 'On this device', album: 'Local files', duration: 60, source: 'local', palette: 'blue', mark: id, ...fields });
const initial = usePlayer.getState(); let root: Root; let container: HTMLDivElement;
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); usePlayer.setState(initial, true); native.value = false; vi.restoreAllMocks(); });
async function mount(element: React.ReactElement) { container = document.createElement('div'); document.body.appendChild(container); await act(async () => { root = createRoot(container); root.render(React.createElement(MemoryRouter, null, element)); }); }
async function click(label: string, scope: ParentNode = container) { const button = [...scope.querySelectorAll('button')].find((b) => b.textContent?.trim() === label); expect(button, label).toBeTruthy(); await act(async () => button!.click()); }
function inputValue(input: HTMLInputElement, value: string) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); }
describe('folders and files', () => {
  it('explains temporary browser files and calls import', async () => {
    const open = vi.fn(); usePlayer.setState({ page: 'folders', folders: [], addedFiles: [], excludedPaths: [], tracks: [track('browser-file:1'), track('online', { source: 'online' })], libraryLoading: false, libraryError: null });
    await mount(React.createElement(Pages, { onImportFolder: open }));
    expect(container.textContent).toContain('1 session recording');
    expect(container.textContent).toContain('not retained after refreshing');
    await act(async () => container.querySelector<HTMLButtonElement>('.folders-hero .btn-primary')!.click()); expect(open).toHaveBeenCalledOnce();
    await click('Browse recordings'); expect(usePlayer.getState().page).toBe('library');
  });
  it('filters paths and confirms folder removal and clearing all imported files', async () => {
    native.value = true;
    const removeFolder = vi.fn(), removeTracksFromLibrary = vi.fn(), setAddedFiles = vi.fn();
    usePlayer.setState({ page: 'folders', folders: ['C:\\Music'], addedFiles: ['C:\\Other\\one.mp3', 'C:\\Other\\two.mp3'], tracks: [track('one', { path: 'C:\\Other\\one.mp3' }), track('song', { path: 'C:\\Music\\song.mp3' })], excludedPaths: [], libraryLoading: false, libraryError: null, removeFolder, removeTracksFromLibrary, setAddedFiles });
    await mount(React.createElement(Pages, { onImportFolder: vi.fn() }));
    expect(container.textContent).toContain('2 local recordings');
    const search = container.querySelector<HTMLInputElement>('.album-toolbar input')!;
    await act(async () => inputValue(search, 'one.mp3'));
    expect(container.querySelectorAll('.folder-row')).toHaveLength(1);
    await act(async () => inputValue(search, 'nothing')); expect(container.textContent).toContain('No matching paths');
    await click('Clear search');
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label^="Remove folder"]')!.click());
    expect(document.body.textContent).toContain('Files on disk are never deleted'); expect(removeFolder).not.toHaveBeenCalled();
    await click('Keep folder', document.body); expect(removeFolder).not.toHaveBeenCalled();
    await click('Clear all imported files'); expect(setAddedFiles).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Files on disk will not be deleted');
    await click('Remove all from library'); expect(removeTracksFromLibrary).toHaveBeenCalledWith(['one']); expect(setAddedFiles).toHaveBeenCalledWith([]);
  });
});
describe('insights', () => {
  it('shows honest empty library and a listening action', async () => {
    usePlayer.setState({ tracks: [], trackSnapshots: {}, playCounts: {}, listeningSeconds: {}, favorites: [], recentIds: [] });
    await mount(React.createElement(StatsPage));
    expect(container.querySelector('[aria-label="No library recordings to explore"]')).toBeTruthy();
    expect(container.textContent).toContain('No listening yet');
    await click('Start listening'); expect(usePlayer.getState().page).toBe('library');
  });
  it('includes history snapshots in listening totals but excludes online streams from library exploration', async () => {
    const local = track('Local'), online = track('Online', { source: 'online', reciter: 'Artist', album: 'Album' }), historic = track('Old');
    usePlayer.setState({ tracks: [local, online], trackSnapshots: { Old: snapshotOf(historic) }, playCounts: { Local: 1, Online: 2, Old: 1 }, listeningSeconds: { Local: 30, Online: 90, Old: 60 }, favorites: ['Local'], recentIds: ['Old', 'Online', 'Local'], play: vi.fn() });
    await mount(React.createElement(StatsPage));
    expect(container.textContent).toContain('3 min');
    expect(container.querySelector('[aria-label="Library explored 100 percent"]')).toBeTruthy();
    expect(container.querySelector('.insights-metrics')?.textContent).toContain('1 / 1');
    expect(container.textContent).toContain('No reciter tag'); expect(container.textContent).toContain('No album tag');
    expect(container.querySelector('.top-track-meta b')?.textContent).toBe('Online');
    expect(container.querySelector('.recent-meta b')?.textContent).toBe('Old');
    expect(container.textContent).toContain('totals per recording');
  });
});
