// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
import { AccountPlayerState } from './account-player-state';
let root: ReturnType<typeof createRoot>;
beforeEach(() => { (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true; document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!); invoke.mockReset(); });
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; });
describe('account playback restore', () => {
  it('restores the saved index, position and queue only on explicit action', async () => {
    const saved = { queue: [{ id: 'a', slug: 'a', title: 'A' }, { id: 'b', slug: 'b', title: 'B' }], currentIndex: 1, positionSeconds: 42, updatedAt: 5 };
    invoke.mockResolvedValue({ state: saved }); const restore = vi.fn().mockResolvedValue(undefined);
    await act(async () => root.render(<AccountPlayerState onPlay={() => {}} onRestore={restore}/>));
    await act(async () => document.querySelector<HTMLButtonElement>('.wide-action')!.click());
    expect(restore).not.toHaveBeenCalled();
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Restore queue and position'))!;
    await act(async () => button.click());
    expect(restore).toHaveBeenCalledWith(expect.objectContaining({ currentIndex: 1, positionSeconds: 42, queue: expect.arrayContaining([expect.objectContaining({ slug: 'b' })]) }));
  });
  it('shows an error if restore fails', async () => {
    invoke.mockResolvedValue({ state: { queue: [{ id: 'a', slug: 'a', title: 'A' }], currentIndex: 0, positionSeconds: 0, updatedAt: 5 } });
    await act(async () => root.render(<AccountPlayerState onPlay={() => {}} onRestore={async () => { throw Error(); }}/>));
    await act(async () => document.querySelector<HTMLButtonElement>('.wide-action')!.click());
    await act(async () => [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Restore queue'))!.click());
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not restore playback');
  });
});
