// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ check: vi.fn(), version: vi.fn() }));
vi.mock('./app-updater', () => ({ checkForAndroidUpdate: mocks.check, getInstalledVersion: mocks.version, getLastAndroidUpdateCheck: () => null, isTrustedAndroidApk: () => false }));
vi.mock('./native-updater', () => ({ androidUpdaterAvailable: () => false, cancelAndroidUpdate: vi.fn(), downloadAndroidUpdate: vi.fn(), installAndroidUpdate: vi.fn(), listenForUpdateProgress: vi.fn(), openAndroidReleasePage: vi.fn() }));
import { AndroidUpdatePanel } from './android-update-panel';
it('does not claim a version or check for Android updates in browser preview', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  await act(async () => root.render(<AndroidUpdatePanel/>));
  expect(host.textContent).toContain('Android app required'); expect(host.textContent).toContain('unavailable in this browser preview');
  expect(host.textContent).not.toContain('Installed version'); expect(mocks.check).not.toHaveBeenCalled(); expect(mocks.version).not.toHaveBeenCalled();
  expect([...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Check for updates'))?.disabled).toBe(true);
  await act(async () => root.unmount()); host.remove();
});
