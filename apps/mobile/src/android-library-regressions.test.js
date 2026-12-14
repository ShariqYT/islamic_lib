import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Android library configuration', () => {
  it('registers and grants the command used to hide and restore device recordings', () => {
    const build = readFileSync('src-tauri/tauri-plugin-playback/build.rs', 'utf8');
    const permissions = readFileSync('src-tauri/tauri-plugin-playback/permissions/default.toml', 'utf8');
    expect(build).toContain('"set_music_item_excluded"');
    expect(permissions).toContain('"allow-set-music-item-excluded"');
  });
  it('allows artwork extracted to Android filesDir', () => {
    const config = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
    expect(config.app.security.assetProtocol.scope).toContain('$APPDATA/files/recording-artwork/*');
  });
});

describe('Android playback and location regressions', () => {
  it('prepares an idle player again when the user retries', () => {
    const plugin = readFileSync('src-tauri/tauri-plugin-playback/android/src/main/java/app/islamiclib/playback/PlaybackPlugin.kt', 'utf8');
    expect(plugin).toMatch(/controller\.playbackState == Player\.STATE_IDLE && controller\.mediaItemCount > 0\) controller\.prepare\(\)/);
    expect(plugin).toContain('event.put("message", error.errorCodeName)');
  });
  it('shows the active device location rather than the previous city', () => {
    const main = readFileSync('src/main.tsx', 'utf8');
    expect(main).toContain("value={deviceLocation ? 'device' : city}");
    expect(main).toContain("{ value: 'device', label: 'Current device location' }");
    expect(main).toContain('latitude: deviceLocation.latitude, longitude: deviceLocation.longitude');
  });
});
