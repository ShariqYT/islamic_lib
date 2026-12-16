import { invoke } from '@tauri-apps/api/core';

const ASKED_KEY = 'islamiclib-location-permission-requested-v1';
type PermissionState = { location?: 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' };
function hasAsked(): boolean { try { return localStorage.getItem(ASKED_KEY) === '1'; } catch { return false; } }
function rememberRequest(): void { try { localStorage.setItem(ASKED_KEY, '1'); } catch { /* Session can still request permission. */ } }

/** Request only location on first launch; microphone and notifications remain feature-specific. */
export async function requestInitialLocationPermission(): Promise<void> {
  if (hasAsked()) return;
  const state = await invoke<PermissionState>('plugin:playback|check_permissions');
  if (state.location === 'granted') return;
  if (state.location === 'denied' || state.location === 'prompt-with-rationale') { rememberRequest(); return; }
  rememberRequest();
  await invoke('plugin:playback|request_permissions', { permissions: ['location'] });
}

/** Retry explicitly in app settings after a prior denial. */
export async function currentAndroidLocation(): Promise<{ latitude: number; longitude: number; accuracy: number } | null> {
  let state = await invoke<PermissionState>('plugin:playback|check_permissions');
  if (state.location !== 'granted') {
    if (hasAsked() || state.location === 'denied' || state.location === 'prompt-with-rationale') {
      await invoke('plugin:playback|open_app_settings');
      return null;
    }
    rememberRequest();
    state = await invoke<PermissionState>('plugin:playback|request_permissions', { permissions: ['location'] });
    if (state.location !== 'granted') return null;
  }
  return invoke('plugin:playback|get_device_location');
}
