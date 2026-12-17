import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { UpdateChecker } from '../src/components/UpdateChecker';
import type { UpdateCheckResult } from '../src/services/updater';
const mock = vi.hoisted(() => ({ check: vi.fn(), cached: vi.fn(), notify: vi.fn() }));
vi.mock('../src/services/updater', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/updater')>();
  return { ...actual, checkForAppUpdates: mock.check, getLastUpdateCheck: mock.cached };
});
vi.mock('../src/services/api', async (importOriginal) => ({ ...await importOriginal<typeof import('../src/services/api')>(), notify: mock.notify }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let container: HTMLDivElement;
const result: UpdateCheckResult = { currentVersion: '1.3.0', latestVersion: '1.2.2', tagName: 'v1.2.2', name: 'Release', publishedAt: null, notes: '', hasUpdate: false, releaseUrl: 'https://github.com/ShariqYT/islamic_lib/releases', windowsInstallerUrl: null, windowsMsiUrl: null, androidApkUrl: null, checkedAt: 1 };
beforeEach(() => { mock.cached.mockReset().mockReturnValue(null); mock.check.mockReset(); mock.notify.mockReset(); });
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); });
async function mount(settings = false) { container = document.createElement('div'); document.body.appendChild(container); await act(async () => { root = createRoot(container); root.render(React.createElement(UpdateChecker, { settings })); }); }
describe('update status', () => {
  it('reports a failed check honestly and allows retry', async () => {
    mock.check.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(result);
    await mount(); expect(container.textContent).toContain('Check unavailable'); expect(container.textContent).not.toContain('Up to date');
    const button = [...container.querySelectorAll('button')].find((item) => item.textContent?.includes('Check for updates'))!;
    await act(async () => button.click());
    expect(container.textContent).toContain('Ahead of latest release'); expect(container.textContent).toContain('Installed version is newer');
    expect(mock.check).toHaveBeenCalledTimes(2);
  });
  it('shows version details and expands release notes in settings', async () => {
    mock.cached.mockReturnValue({ ...result, notes: 'Release changes', checkedAt: Date.UTC(2025, 0, 2) });
    await mount(true);
    expect(container.querySelector('.update-settings-facts')?.textContent).toContain('v1.3.0');
    expect(container.querySelector('.update-settings-facts')?.textContent).toContain('v1.2.2');
    expect(container.textContent).not.toContain('Release changes');
    const toggle = container.querySelector<HTMLButtonElement>('.update-notes-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await act(async () => toggle.click()); expect(toggle.getAttribute('aria-expanded')).toBe('true'); expect(container.textContent).toContain('Release changes');
    await act(async () => toggle.click()); expect(container.textContent).not.toContain('Release changes');
  });
  it('marks a stale cached result as unavailable when a fresh check fails', async () => {
    mock.cached.mockReturnValue(result); mock.check.mockRejectedValueOnce(new Error('offline'));
    await mount(); expect(container.textContent).toContain('Ahead of latest release');
    const button = [...container.querySelectorAll('button')].find((item) => item.textContent?.includes('Check for updates'))!;
    await act(async () => button.click()); expect(container.textContent).toContain('Check unavailable'); expect(container.textContent).not.toContain('Ahead of latest release');
  });
});
