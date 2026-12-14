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
