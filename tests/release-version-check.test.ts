import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { check } = createRequire(import.meta.url)('../scripts/check-release-versions.cjs');

describe('release version preflight', () => {
  it('accepts matching app versions and rejects mismatched or malformed versions', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'islamiclib-release-test-'));
    try {
      for (const app of ['desktop', 'mobile']) {
        const dir = path.join(root, 'apps', app, 'src-tauri');
        mkdirSync(dir, { recursive: true });
        writeFileSync(path.join(dir, 'tauri.conf.json'), JSON.stringify({ version: '2.1.0' }));
      }
      expect(check('2.1.0', root)).toEqual({ desktop: '2.1.0', mobile: '2.1.0' });
      expect(() => check('2.0.0', root)).toThrow('desktop: 2.1.0, Android: 2.1.0');
      expect(() => check('2.1.0 & something', root)).toThrow('X.Y.Z');
      writeFileSync(path.join(root, 'apps/mobile/src-tauri/tauri.conf.json'), JSON.stringify({ version: '2.0.0' }));
      expect(() => check('2.1.0', root)).toThrow('Android: 2.0.0');
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it('calls the helper outside cmd.exe delayed-expansion parsing and before publishing', () => {
    const batch = readFileSync('publish-release.bat', 'utf8');
    expect(batch).toContain('node scripts\\check-release-versions.cjs "%VERSION%" || exit /b 1');
    expect(batch).not.toContain('if(d!==v||m!==v)');
    expect(batch.indexOf('check-release-versions.cjs')).toBeLessThan(batch.indexOf('gh release create'));
  });
});
