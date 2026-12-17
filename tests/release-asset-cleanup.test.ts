import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const { plan, requiredFor } = createRequire(import.meta.url)('../scripts/prune-release-assets.cjs');
const latest = { id: 2, tag_name: 'v1.1.0', published_at: '2026-01-02T00:00:00Z', draft: false, prerelease: false, assets: requiredFor('v1.1.0').map((name: string, id: number) => ({ id, name, state: 'uploaded', size: 1 })) };
const releases = [latest, { id: 1, tag_name: 'v1.0.0', published_at: '2026-01-01T00:00:00Z', assets: [{ id: 10, name: 'app.apk' }, { id: 11, name: 'notes.json' }] }, { id: 3, tag_name: 'draft', draft: true, assets: [{ id: 12 }] }, { id: 4, tag_name: 'future', published_at: '2026-01-03T00:00:00Z', assets: [{ id: 13 }] }];
describe('old release asset cleanup', () => {
  it('requires the active Tauri APK rather than the legacy Android APK', () => {
    expect(requiredFor('v1.1.0')).toContain('IslamicLib-Tauri-Android-latest.apk');
    const legacyOnly = { ...latest, assets: latest.assets.map((asset: { name: string }) => asset.name === 'IslamicLib-Tauri-Android-latest.apk' ? { ...asset, name: 'IslamicLib-Android-latest.apk' } : asset) };
    expect(() => plan(legacyOnly, releases, 'v1.1.0')).toThrow();
  });
  it('only selects assets from earlier published releases', () => expect(plan(latest, releases, 'v1.1.0').map((x: {id: number}) => x.id)).toEqual([10, 11]));
  it('refuses non-latest, missing and zero-byte assets', () => {
    expect(() => plan(latest, releases, 'v1.0.0')).toThrow();
    expect(() => plan({ ...latest, assets: latest.assets.slice(1) }, releases, 'v1.1.0')).toThrow();
    expect(() => plan({ ...latest, assets: latest.assets.map((a: object) => ({ ...a, size: 0 })) }, releases, 'v1.1.0')).toThrow();
  });
  it('does not treat a draft or prerelease as latest', () => {
    expect(() => plan({ ...latest, draft: true }, releases, 'v1.1.0')).toThrow();
    expect(() => plan({ ...latest, prerelease: true }, releases, 'v1.1.0')).toThrow();
  });
});
