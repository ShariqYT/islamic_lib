import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const file = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
describe('native playback visualizer wiring', () => {
  it('captures the local player session rather than an audio input', () => {
    const plugin = file('../src-tauri/tauri-plugin-playback/android/src/main/java/app/islamiclib/playback/PlaybackPlugin.kt');
    expect(plugin).toContain('Visualizer(sessionId)');
    expect(plugin).toContain('app.islamiclib.playback.EQUALIZER_SESSION');
    expect(plugin).toContain('visualizer?.release()');
    expect(plugin).not.toContain('AudioRecord(');
    expect(file('../src-tauri/tauri-plugin-playback/android/src/main/AndroidManifest.xml')).toContain('android.permission.RECORD_AUDIO');
    expect(file('../src-tauri/tauri-plugin-playback/permissions/default.toml')).toContain('allow-visualizer-read');
  });
});
