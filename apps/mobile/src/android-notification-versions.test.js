import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cancel, isPermissionGranted, requestPermission } from '@tauri-apps/plugin-notification';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('Android notification plugin versions', () => {
  it('keeps the JS package pinned to the Rust plugin version in both lockfiles', () => {
    const manifest = JSON.parse(read('../package.json'));
    const npmLock = JSON.parse(read('../package-lock.json'));
    const cargoManifest = read('../src-tauri/Cargo.toml');
    const cargoLock = read('../src-tauri/Cargo.lock');
    const version = cargoLock.match(/\[\[package\]\]\s+name = "tauri-plugin-notification"\s+version = "([^"]+)"/)?.[1];
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(cargoManifest).toContain(`tauri-plugin-notification = "=${version}"`);
    expect(manifest.dependencies['@tauri-apps/plugin-notification']).toBe(version);
    expect(npmLock.packages[''].dependencies['@tauri-apps/plugin-notification']).toBe(version);
    expect(npmLock.packages['node_modules/@tauri-apps/plugin-notification'].version).toBe(version);
  });
  it('exposes the APIs used by Android reminders', () => {
    expect([cancel, isPermissionGranted, requestPermission].every((fn) => typeof fn === 'function')).toBe(true);
  });
});
