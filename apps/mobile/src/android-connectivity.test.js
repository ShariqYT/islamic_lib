import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const service = readFileSync(new URL('../src-tauri/tauri-plugin-playback/android/src/main/java/app/islamiclib/playback/PlaybackService.kt', import.meta.url), 'utf8');
const manifest = readFileSync(new URL('../src-tauri/tauri-plugin-playback/android/src/main/AndroidManifest.xml', import.meta.url), 'utf8');

describe('Android playback connectivity contract', () => {
  it('keeps audio focus and noisy-output handling in the foreground service', () => {
    expect(service).toContain('.setAudioAttributes(audioAttributes, true)');
    expect(service).toContain('.setHandleAudioBecomingNoisy(true)');
    expect(manifest).toContain('android:foregroundServiceType="mediaPlayback"');
  });
  it('falls back to local playback if Cast initialization fails', () => {
    expect(service).toMatch(/try\s*\{\s*Cast\.getSingletonInstance[\s\S]*?CastPlayer\.Builder[\s\S]*?catch\s*\(_: Exception\)\s*\{\s*player\s*\}/);
  });
  it('removes the persisted queue when playback is cleared', () => {
    expect(service).toMatch(/if \(player\.mediaItemCount == 0\)\s*\{\s*playbackPreferences\.edit\(\)\.remove\("queue"\)/);
  });
});
