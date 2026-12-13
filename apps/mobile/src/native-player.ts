import { addPluginListener, invoke, isTauri } from '@tauri-apps/api/core';

export type NativePlaybackEvent = { id?: string; playing?: boolean; state?: 'idle' | 'buffering' | 'ready' | 'ended' | 'error' | 'unknown'; message?: string };
export type NativeSource = { uri: string; title: string; artist: string; playbackId: string };
export function androidPlaybackAvailable(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) && isTauri();
}
export function playNative(source: NativeSource): Promise<unknown> { return invoke('plugin:playback|play', source); }
export function pauseNative(): Promise<unknown> { return invoke('plugin:playback|pause'); }
export function resumeNative(): Promise<unknown> { return invoke('plugin:playback|resume'); }
export function stopNative(): Promise<unknown> { return invoke('plugin:playback|stop'); }
export function listenNative(handler: (event: NativePlaybackEvent) => void) { return addPluginListener<NativePlaybackEvent>('playback', 'playback-state', handler); }
