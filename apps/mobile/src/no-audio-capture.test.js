import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Android playback permissions', () => {
  it('does not declare or request audio capture for the player', () => {
    const base = 'src-tauri/tauri-plugin-playback/android/src/main/';
    const manifest = readFileSync(base + 'AndroidManifest.xml', 'utf8');
    const plugin = readFileSync(base + 'java/app/islamiclib/playback/PlaybackPlugin.kt', 'utf8');
    expect(manifest).not.toContain('RECORD_AUDIO');
    expect(plugin).not.toContain('RECORD_AUDIO');
    expect(plugin).not.toContain('android.media.audiofx.Visualizer');
  });
});
