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

describe('Media3 controller permissions', () => {
  it('uses the Media3 asynchronous connection defaults and grants our app player controls', () => {
    expect(service).toContain('override fun onConnectAsync(');
    expect(service).toContain('AcceptedResultBuilder(session, controller)');
    expect(service).toContain('controller.packageName == packageName && controller.uid == android.os.Process.myUid()');
    expect(service).toContain('.setAvailablePlayerCommands(MediaSession.ConnectionResult.DEFAULT_PLAYER_COMMANDS)');
    expect(service).not.toContain('super.onConnect(session, controller)');
  });
});
