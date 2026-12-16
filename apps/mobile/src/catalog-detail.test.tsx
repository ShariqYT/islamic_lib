// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatalogDetail } from './catalog-detail';

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: () => Promise.reject(new Error('unavailable')) }));
const track = { id: 'id', slug: 'sample-track', title: 'Sample recording', primaryArtist: { name: 'Artist' }, downloadAllowed: true };
let root: ReturnType<typeof createRoot> | undefined;
afterEach(() => { if (root) act(() => root!.unmount()); root = undefined; document.body.innerHTML = ''; });
describe('catalog recording details', () => {
  it('retains the selected recording and actions when full details fail', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    root = createRoot(document.getElementById('root')!);
    const onPlay = vi.fn();
    await act(async () => { root!.render(<CatalogDetail target={{ kind: 'track', slug: track.slug, track }} onClose={() => {}} onOpen={() => {}} onPlay={onPlay} onDownload={() => {}} onQueue={() => {}}/>); });
    expect(document.body.textContent).toContain('Sample recording');
    expect(document.body.textContent).toContain('Artist');
    expect(document.body.textContent).toContain('Full details could not be loaded');
    const play = [...document.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Play')!;
    act(() => play.click());
    expect(onPlay).toHaveBeenCalledWith(track);
  });
});
