import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), addPluginListener: vi.fn(), isTauri: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => mocks);
import { listenNative, pauseNative, playNative, resumeNative, stopNative, nativeStatus, seekNative, sleepTimerNative, openEqualizerNative, requestVisualizationPermission, startNativeVisualizer, readNativeVisualizer, stopNativeVisualizer } from './native-player';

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
  it('requests visualizer permission only when explicitly asked and uses playback capture commands', async () => {
    mocks.invoke.mockResolvedValueOnce({ audioVisualization: 'prompt' }).mockResolvedValueOnce({ audioVisualization: 'granted' });
    expect(await requestVisualizationPermission()).toBe(true);
    expect(mocks.invoke).toHaveBeenNthCalledWith(1, 'plugin:playback|check_permissions');
    expect(mocks.invoke).toHaveBeenNthCalledWith(2, 'plugin:playback|request_permissions', { permissions: ['audioVisualization'] });
    await startNativeVisualizer(); await readNativeVisualizer(); await stopNativeVisualizer();
    expect(mocks.invoke.mock.calls.slice(2).map(([name]) => name)).toEqual(['plugin:playback|visualizer_start', 'plugin:playback|visualizer_read', 'plugin:playback|visualizer_stop']);
  });
  it('does not prompt again after permission is denied', async () => {
    mocks.invoke.mockResolvedValueOnce({ audioVisualization: 'denied' });
    expect(await requestVisualizationPermission()).toBe(false);
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
  });
  it('subscribes to playback state without polling' , async () => {
    const handler = vi.fn();
    mocks.addPluginListener.mockResolvedValue({ unregister: vi.fn() });
    await listenNative(handler);
    expect(mocks.addPluginListener).toHaveBeenCalledWith('playback', 'playback-state', handler);
  });
});
