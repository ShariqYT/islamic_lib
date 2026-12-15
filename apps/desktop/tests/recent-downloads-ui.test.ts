import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Pages } from '../src/pages/Pages';
import { DownloadsPage } from '../src/pages/DownloadsPage';
import { usePlayer } from '../src/stores/player';
import type { DownloadedTrack, Track } from '../src/types';
import { removeDownload } from '../src/services/downloads';
vi.mock('../src/services/downloads', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/downloads')>();
  return { ...actual, removeDownload: vi.fn(async (slug: string) => { usePlayer.getState().removeDownload(slug); }) };
});
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const track = (id: string, fields: Partial<Track> = {}): Track => ({ id, title: id, reciter: 'On this device', album: 'Local files', duration: 60, source: 'local', palette: 'blue', mark: id, ...fields });
const download = (slug: string, at: number): DownloadedTrack => ({ slug, onlineId: slug, title: slug, reciter: 'Artist', album: 'Album', duration: 60, filename: `${slug}.mp3`, path: `/audio/${slug}`, sizeBytes: 1024, at });
const initial = usePlayer.getState(); let root: Root; let container: HTMLDivElement;
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); usePlayer.setState(initial, true); vi.restoreAllMocks(); });
function inputValue(input: HTMLInputElement, value: string) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); }
async function click(label: string) { const button = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label); expect(button, label).toBeTruthy(); await act(async () => button!.click()); }
async function mount(component: React.ReactElement) { container = document.createElement('div'); document.body.appendChild(container); await act(async () => { root = createRoot(container); root.render(component); }); }
describe('recently played', () => {
  it('shows an actionable empty state', async () => {
    usePlayer.setState({ page: 'recent', recentIds: [], tracks: [], trackSnapshots: {} });
    await mount(React.createElement(Pages, { onImportFolder: vi.fn() }));
    expect(container.textContent).toContain('No listening history yet');
    await click('Browse recordings'); expect(usePlayer.getState().page).toBe('library');
  });
  it('keeps recent order, skips missing tracks for play all, and plays filtered rows in context', async () => {
    const play = vi.fn();
    usePlayer.setState({ page: 'recent', tracks: [track('Missing', { fileMissing: true }), track('Beta'), track('Alpha'), track('Online', { source: 'online' })], recentIds: ['Missing', 'Beta', 'Alpha', 'Online'], trackSnapshots: {}, selection: [], play });
    await mount(React.createElement(Pages, { onImportFolder: vi.fn() }));
    expect(container.textContent).toContain('1 missing from library');
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(3);
    await click('Play all'); expect(play).toHaveBeenLastCalledWith('Beta', ['Beta', 'Alpha']);
    vi.spyOn(Math, 'random').mockReturnValue(0); await click('Shuffle'); expect(play).toHaveBeenLastCalledWith('Alpha', ['Alpha', 'Beta']);
    const search = container.querySelector<HTMLInputElement>('.album-toolbar input')!;
    await act(async () => inputValue(search, 'Alpha'));
    expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(1);
    await act(async () => container.querySelector<HTMLElement>('.list-row-enhanced')!.click());
    expect(play).toHaveBeenLastCalledWith('Alpha', ['Alpha']);
    await act(async () => inputValue(search, 'nothing')); expect(container.textContent).toContain('No matching recordings');
    await click('Clear search'); expect(container.querySelectorAll('.list-row-enhanced')).toHaveLength(3);
  });
});
describe('downloads', () => {
  it('shows account and catalog actions in the empty state', async () => {
    usePlayer.setState({ downloads: {}, downloadingSlugs: [], signedInEmail: '' });
    await mount(React.createElement(DownloadsPage));
    expect(container.textContent).toContain('Nothing downloaded yet');
    expect(container.textContent).toContain('0 B on disk');
    await click('Go to Account'); expect(usePlayer.getState().page).toBe('account');
    await click('Browse the catalog'); expect(usePlayer.getState().page).toBe('online');
  });
  it('plays and filters downloads, and asks before removing', async () => {
    const alpha = download('Alpha', 1000), beta = download('Beta', 2000), play = vi.fn(), addOnlineTracks = vi.fn();
    usePlayer.setState({ downloads: { Alpha: alpha, Beta: beta }, downloadingSlugs: ['third'], signedInEmail: 'user@example.com', play, addOnlineTracks });
    await mount(React.createElement(DownloadsPage));
    expect(container.textContent).toContain('2.0 KB on disk'); expect(container.textContent).toContain('1 downloading');
    await click('Play all'); expect(play).toHaveBeenLastCalledWith('Beta', ['Beta', 'Alpha']);
    const search = container.querySelector<HTMLInputElement>('[aria-label="Search downloaded recordings"]')!;
    await act(async () => inputValue(search, 'Alpha'));
    expect(container.querySelectorAll('.downloads-row')).toHaveLength(1);
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Play Alpha"]')!.click()); expect(play).toHaveBeenLastCalledWith('Alpha', ['Alpha']);
    await click('Remove'); expect(removeDownload).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Its file will be deleted');
    await click('Cancel'); expect(removeDownload).not.toHaveBeenCalled();
    await click('Remove'); await click('Remove download'); expect(removeDownload).toHaveBeenCalledWith('Alpha');
    expect(usePlayer.getState().downloads.Alpha).toBeUndefined();
    expect(container.textContent).toContain('No matching downloads');
    await click('Clear search'); expect(container.querySelectorAll('.downloads-row')).toHaveLength(1);
  });
});
