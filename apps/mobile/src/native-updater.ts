import { addPluginListener, invoke, isTauri } from '@tauri-apps/api/core';

export type UpdateDownloadProgress = { downloaded: number; total: number };
export type AndroidUpdateMetadata = { version: string; url: string; digest: string; size: number };

export function androidUpdaterAvailable(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) && isTauri();
}

export function listenForUpdateProgress(handler: (progress: UpdateDownloadProgress) => void) {
  return addPluginListener<UpdateDownloadProgress>('playback', 'update-download-progress', handler);
}

export function downloadAndroidUpdate(metadata: AndroidUpdateMetadata): Promise<{ cancelled?: boolean }> {
  return invoke('plugin:playback|download_android_update', metadata);
}

export function cancelAndroidUpdate(): Promise<void> {
  return invoke('plugin:playback|cancel_android_update');
}

export function installAndroidUpdate(metadata: Omit<AndroidUpdateMetadata, 'url'>): Promise<{ permissionRequired?: boolean }> {
  return invoke('plugin:playback|install_android_update', metadata);
}

export function openAndroidReleasePage(): Promise<void> {
  return invoke('plugin:playback|open_update_release_page');
}
