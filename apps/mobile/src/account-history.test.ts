import { describe, expect, it, vi } from 'vitest';
import { AccountHistoryTracker } from './account-history';
describe('account listening history', () => {
  it('creates one session and records actual playing intervals on pause and completion', async () => {
    let now = 1000; const send = vi.fn().mockResolvedValue(undefined);
    const tracker = new AccountHistoryTracker(send, () => now, () => 'session');
    tracker.start('track'); now += 5000; tracker.pause(); now += 3000; tracker.start('track'); now += 2000; tracker.finish(true); await tracker.flush();
    expect(send.mock.calls.map(([value]) => [value.action, value.seconds, value.completed])).toEqual([['start', 0, false], ['update', 5, false], ['update', 7, true]]);
  });
  it('reports network failure without breaking later updates', async () => {
    const error = vi.fn(), send = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue(undefined);
    const tracker = new AccountHistoryTracker(send, () => 1, () => 'session', error);
    tracker.start('track'); tracker.finish(); await tracker.flush(); expect(error).toHaveBeenCalledOnce(); expect(send).toHaveBeenCalledTimes(2);
  });
});
