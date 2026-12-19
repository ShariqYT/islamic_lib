import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DesktopSyncControl } from '../src/components/DesktopSyncControl';
const mocks = vi.hoisted(() => ({ prepare: vi.fn(), commit: vi.fn() }));
vi.mock('../src/services/desktop-sync', () => ({ prepareDesktopSync: mocks.prepare, commitDesktopSync: mocks.commit }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let container: HTMLDivElement;
const documentData = () => ({ version: 1 as const, tracks: [], playlists: [], favorites: [], recentIds: [], insights: [], downloads: [], settings: { theme: 'midnight', accent: '#b8a6ff', surfaceMaterial: 'soft', appearanceMode: 'dark', powerMode: 'balanced', volume: 80, speed: 1, shuffle: false, repeatMode: 'off', uiLanguage: 'en' } });
beforeEach(() => { mocks.prepare.mockReset(); mocks.commit.mockReset(); container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); });
afterEach(async () => { await act(async () => root.unmount()); container.remove(); });
async function click(text: string) { const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes(text)); expect(button).toBeTruthy(); await act(async () => button!.click()); }
describe('desktop sync review', () => {
  it('requires confirmation before saving and allows cancellation', async () => {
    mocks.prepare.mockResolvedValue({ userId: '507f1f77bcf86cd799439011', email: 'user@example.com', revision: 0, local: documentData(), base: null, remote: null, identities: {}, conflicts: [] });
    await act(async () => root.render(React.createElement(DesktopSyncControl)));
    await click('Sync desktop backup');
    expect(document.querySelector('[role=dialog]')?.textContent).toContain('user@example.com');
    expect(mocks.commit).not.toHaveBeenCalled();
    await click('Cancel');
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(mocks.commit).not.toHaveBeenCalled();
  });
  it('requires a choice for conflicting settings', async () => {
    const base = documentData(), local = documentData(), remote = documentData(); local.settings.volume = 25; remote.settings.volume = 40;
    mocks.prepare.mockResolvedValue({ userId: '507f1f77bcf86cd799439011', email: 'user@example.com', revision: 2, local, base, remote, identities: {}, conflicts: [{ area: 'Settings', id: 'volume', base: { present: true, value: 80 }, local: { present: true, value: 25 }, remote: { present: true, value: 40 } }] });
    mocks.commit.mockResolvedValue(undefined);
    await act(async () => root.render(React.createElement(DesktopSyncControl))); await click('Sync desktop backup');
    const confirm = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Confirm sync')!;
    expect(confirm.disabled).toBe(true);
    const account = [...document.querySelectorAll('input[type=radio]')][1] as HTMLInputElement;
    await act(async () => account.click()); expect(confirm.disabled).toBe(false);
    await click('Confirm sync'); expect(mocks.commit).toHaveBeenCalledOnce();
    expect(mocks.commit.mock.calls[0]?.[1]).toEqual({ '["Settings","volume"]': 'remote' });
  });
});
