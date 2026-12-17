import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), addPluginListener: vi.fn(), isTauri: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => mocks);
import { listenNative, pauseNative, playNative, resumeNative, stopNative, nativeStatus, seekNative, sleepTimerNative, openEqualizerNative } from './native-player';

beforeEach(() => { vi.clearAllMocks(); mocks.invoke.mockResolvedValue({}); });
describe('native playback bridge', () => {
  it('passes the playback request and session id to the plugin', async () => {
    const source = { uri: 'https://cdn.islamic.network/audio.mp3', title: 'Reading', artist: 'Reciter', playbackId: 'play-1' };
    await playNative(source);
    expect(mocks.invoke).toHaveBeenCalledWith('plugin:playback|play', source);
  });
  it('uses separate pause, resume and stop commands', async () => {
    await pauseNative(); await resumeNative(); await stopNative();
    expect(mocks.invoke.mock.calls.map(([name]) => name)).toEqual(['plugin:playback|pause', 'plugin:playback|resume', 'plugin:playback|stop']);
  });
  it('requests playback status and seeks in milliseconds', async () => {
    await nativeStatus(); await seekNative(1250.4);
    expect(mocks.invoke).toHaveBeenCalledWith('plugin:playback|status');
    expect(mocks.invoke).toHaveBeenCalledWith('plugin:playback|seek', { positionMs: 1250 });
  });
  it('forwards a sleep timer to the Android service', async () => {
    await sleepTimerNative(900000);
    expect(mocks.invoke).toHaveBeenCalledWith('plugin:playback|sleep_timer', { durationMs: 900000 });
  });
  it('opens the system equalizer through the native plugin', async () => {
    await openEqualizerNative();
    expect(mocks.invoke).toHaveBeenCalledWith('plugin:playback|open_equalizer');
  });
  it('subscribes to playback state without polling' , async () => {
    const handler = vi.fn();
    mocks.addPluginListener.mockResolvedValue({ unregister: vi.fn() });
    await listenNative(handler);
    expect(mocks.addPluginListener).toHaveBeenCalledWith('playback', 'playback-state', handler);
  });
});
