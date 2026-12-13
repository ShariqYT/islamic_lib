import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const source = readFileSync(new URL('./main.tsx', import.meta.url), 'utf8');
const service = readFileSync(new URL('../src-tauri/tauri-plugin-playback/android/src/main/java/app/islamiclib/playback/PlaybackService.kt', import.meta.url), 'utf8');
describe('playback restore safeguards', () => {
  it('leaves web restore paused and ignores an older web audio source', () => {
    expect(source).toContain('if (restorePaused) setIsPlaying(false)');
    expect(source).toContain('webSourceId.current !== playing.id');
    expect(source).toContain('if (!nativeActive || !isPlaying || castConnected');
  });
  it('does not auto-play the persisted native queue and ignores old in-app volume', () => {
    expect(service).toContain('player.playWhenReady = false');
    expect(service).toContain('crossfadeBaseVolume = 1f');
  });
});
