import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/services/api', () => ({ apiBase: () => 'https://example.invalid' }));
import { checkForAppUpdates, getLastUpdateCheck } from '../src/services/updater';
afterEach(() => vi.unstubAllGlobals());
describe('update check failures', () => {
  it('does not fabricate an up-to-date release when both sources fail', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(checkForAppUpdates()).rejects.toThrow('Could not check for updates');
    expect(getLastUpdateCheck()).toBeNull();
  });
});
