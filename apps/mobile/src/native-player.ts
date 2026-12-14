import { addPluginListener, invoke, isTauri } from '@tauri-apps/api/core';
import type { DeviceLibraryItem } from './library';

export type NativePlaybackEvent = { id?: string; queueIndex?: number; playing?: boolean; remote?: boolean; uri?: string; title?: string; artist?: string; artworkUri?: string; state?: 'idle' | 'buffering' | 'ready' | 'ended' | 'error' | 'transition' | 'unknown'; message?: string };
export type NativeSource = { uri: string; title: string; artist: string; playbackId: string; artworkUri?: string | null; volume?: number };
export type NativeQueueSource = { id: string; uri: string; title: string; artist: string; artworkUri?: string | null };
export function androidPlaybackAvailable(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) && isTauri();
}
export function playNative(source: NativeSource): Promise<unknown> { return invoke('plugin:playback|play', source); }
export function setNativeQueue(items: NativeQueueSource[], currentId: string, positionMs: number, volume: number, shuffle: boolean, repeatMode: 'off' | 'all' | 'one', crossfadeSeconds: number, startPlayback = true): Promise<unknown> { return invoke('plugin:playback|set_native_queue', { items, currentId, positionMs: Math.max(0, Math.round(positionMs)), volume: Math.max(0, Math.min(1, volume)), shuffle, repeatMode, startPlayback, crossfadeSeconds: Math.max(0, Math.min(12, Math.round(crossfadeSeconds))) }); }
export function pauseNative(): Promise<unknown> { return invoke('plugin:playback|pause'); }
export function resumeNative(): Promise<unknown> { return invoke('plugin:playback|resume'); }
export function stopNative(): Promise<unknown> { return invoke('plugin:playback|stop'); }
export type NativeStatus = { playing: boolean; positionMs: number; durationMs: number; mediaItemIndex?: number; remote?: boolean; mediaId?: string; title?: string; artist?: string; artworkUri?: string; uri?: string };
export function nativeStatus(): Promise<NativeStatus> { return invoke('plugin:playback|status'); }
export function seekNative(positionMs: number): Promise<unknown> { return invoke('plugin:playback|seek', { positionMs: Math.max(0, Math.round(positionMs)) }); }
export function sleepTimerNative(durationMs: number): Promise<{ remainingMs: number }> { return invoke('plugin:playback|sleep_timer', { durationMs }); }
export function openEqualizerNative(): Promise<unknown> { return invoke('plugin:playback|open_equalizer'); }
export function openCastPickerNative(): Promise<unknown> { return invoke('plugin:playback|open_cast_picker'); }
export function openOutputPickerNative(): Promise<unknown> { return invoke('plugin:playback|open_output_picker'); }
export function setNativeEqualizer(bands: number[], enabled: boolean): Promise<unknown> { return invoke('plugin:playback|set_equalizer', { bands: bands.map((gain) => Math.round(Math.max(-12, Math.min(12, gain)))), enabled }); }
export function setNativePlaybackSpeed(speed: number): Promise<unknown> { return invoke('plugin:playback|set_playback_speed', { speed }); }
export function setNativeVolume(volume: number): Promise<unknown> { return invoke('plugin:playback|set_volume', { volume: Math.max(0, Math.min(100, Math.round(volume))) }); }
export function openExternalNative(url: string): Promise<unknown> { return invoke('plugin:playback|open_external_url', { url }); }
export function enterPictureInPictureNative(): Promise<unknown> { return invoke('plugin:playback|enter_picture_in_picture'); }
export function chooseMusicFolderNative(): Promise<{ cancelled: boolean; uri?: string; name?: string }> { return invoke('plugin:playback|choose_music_folder'); }
export function chooseAudioFilesNative(): Promise<{ cancelled: boolean; count?: number }> { return invoke('plugin:playback|choose_audio_files'); }
export function scanMusicFoldersNative(): Promise<{ items: DeviceLibraryItem[] }> { return invoke('plugin:playback|scan_music_folders'); }
export function removeMusicFolderNative(uri: string): Promise<unknown> { return invoke('plugin:playback|remove_music_folder', { uri }); }
export function setMusicItemExcludedNative(uri: string, excluded: boolean): Promise<unknown> { return invoke('plugin:playback|set_music_item_excluded', { uri, excluded }); }
export function listenNative(handler: (event: NativePlaybackEvent) => void) { return addPluginListener<NativePlaybackEvent>('playback', 'playback-state', handler); }

/** Android requires RECORD_AUDIO for the playback-session Visualizer, even though it does not capture microphone audio. */
export async function requestVisualizationPermission(): Promise<boolean> {
  let state = await invoke<{ audioVisualization?: string }>('plugin:playback|check_permissions');
  if (state.audioVisualization === 'prompt' || state.audioVisualization === 'prompt-with-rationale') state = await invoke('plugin:playback|request_permissions', { permissions: ['audioVisualization'] });
  return state.audioVisualization === 'granted';
}
export function startNativeVisualizer(): Promise<unknown> { return invoke('plugin:playback|visualizer_start'); }
export function readNativeVisualizer(): Promise<{ frequency: number[]; waveform: number[] }> { return invoke('plugin:playback|visualizer_read'); }
export function stopNativeVisualizer(): Promise<unknown> { return invoke('plugin:playback|visualizer_stop'); }
