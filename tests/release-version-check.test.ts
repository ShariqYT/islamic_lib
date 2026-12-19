import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { check, checkMarkers } = createRequire(import.meta.url)('../scripts/check-release-versions.cjs');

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
  it('accepts incidental marker whitespace but never a different or malformed version', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'islamiclib-markers-test-'));
    try {
      const dir = path.join(root, 'dist-releases');
      mkdirSync(dir);
      const windows = path.join(dir, 'windows-build-version.txt');
      const android = path.join(dir, 'tauri-android-build-version.txt');
      writeFileSync(windows, '2.1.0 \r\n');
      writeFileSync(android, '\ufeff2.1.0\r\n');
      expect(() => checkMarkers('2.1.0', root)).not.toThrow();
      writeFileSync(windows, '2.0.0 \r\n');
      expect(() => checkMarkers('2.1.0', root)).toThrow('Windows installer marker does not match 2.1.0 (found "2.0.0")');
      writeFileSync(windows, '2.1.0\n2.0.0');
      expect(() => checkMarkers('2.1.0', root)).toThrow('Windows installer marker');
      writeFileSync(windows, '2.1.0\r\n');
      writeFileSync(android, '2.0.0\r\n');
      expect(() => checkMarkers('2.1.0', root)).toThrow('Android installer marker');
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it('calls the helper outside cmd.exe delayed-expansion parsing and before publishing', () => {
    const batch = readFileSync('publish-release.bat', 'utf8');
    expect(batch).toContain('node scripts\\check-release-versions.cjs "%VERSION%" || exit /b 1');
    expect(batch).not.toContain('if(d!==v||m!==v)');
    expect(batch).toContain('node scripts\\check-release-versions.cjs "%VERSION%" --markers || exit /b 1');
    expect(readFileSync('apps/desktop/build-windows.bat', 'utf8')).toContain('echo(%VERSION%\nif errorlevel 1 exit /b 1');
    expect(batch.indexOf('check-release-versions.cjs')).toBeLessThan(batch.indexOf('gh release create'));
  });
});
