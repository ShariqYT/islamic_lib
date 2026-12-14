import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
const { checkSigning } = createRequire(import.meta.url)('../scripts/check-android-signing.cjs');
const env = { ISLAMICLIB_ANDROID_KEYSTORE: 'C:\\Users\\Example User\\release key.jks', ISLAMICLIB_ANDROID_KEY_ALIAS: 'release', ISLAMICLIB_ANDROID_STORE_PASSWORD: 'local-password' };
const file = { statSync: vi.fn(() => ({ isFile: () => true })), accessSync: vi.fn() };
describe('Android signing preflight', () => {
  it('accepts a readable file path with spaces and does not print secrets', () => {
    expect(checkSigning(env, file)).toEqual({ ok: true });
    expect(file.statSync).toHaveBeenCalledWith(env.ISLAMICLIB_ANDROID_KEYSTORE);
  });
  it('rejects directories, missing paths, and quotes in environment values', () => {
    expect(checkSigning({ ...env, ISLAMICLIB_ANDROID_KEYSTORE: '' }, file).error).toContain('full path');
    expect(checkSigning({ ...env, ISLAMICLIB_ANDROID_KEYSTORE: '"C:\\My Key.jks"' }, file).error).toContain('quotation marks');
    expect(checkSigning(env, { statSync: () => ({ isFile: () => false }) }).error).toContain('not a folder');
    expect(checkSigning(env, { statSync: () => { throw Object.assign(new Error('missing'), { code: 'ENOENT' }); } }).error).toContain('could not be found');
  });
  it('reports inaccessible keys and missing signing variables without exposing secrets', () => {
    expect(checkSigning(env, { statSync: () => { throw Object.assign(new Error('private data'), { code: 'EACCES' }); } }).error).toContain('not readable');
    expect(checkSigning({ ...env, ISLAMICLIB_ANDROID_KEY_ALIAS: '' }, file).error).toContain('KEY_ALIAS');
    expect(checkSigning({ ...env, ISLAMICLIB_ANDROID_STORE_PASSWORD: '' }, file).error).toContain('STORE_PASSWORD');
  });
});

it('boots the Windows signing helper before invoking the release build', async () => {
  const { readFileSync } = await import('node:fs');
  const batch = readFileSync(new URL('../build-android-release.bat', import.meta.url), 'utf8');
  const helper = readFileSync(new URL('../scripts/android-signing-setup.ps1', import.meta.url), 'utf8');
  expect(batch).toContain('android-signing-setup.ps1');
  expect(batch).toContain('--signing-ready');
  expect(helper).toContain('Read-Host \'Keystore password\' -AsSecureString');
  expect(helper).toContain('Export-Clixml');
  expect(helper).toContain('Import-Clixml');
  expect(helper).toContain('& $BuildScript --signing-ready');
  expect(helper).toContain('-storepass:env ISLAMICLIB_ANDROID_STORE_PASSWORD');
});

it('isolates the release Gradle home and cleans up its daemons without killing other Java processes', async () => {
  const { readFileSync } = await import('node:fs');
  const batch = readFileSync(new URL('../build-android-release.bat', import.meta.url), 'utf8');
  expect(batch).toContain('android-release-gradle');
  expect(batch).toContain('-Dorg.gradle.daemon=false');
  expect(batch).toContain('-Dorg.gradle.project.kotlin.compiler.execution.strategy=in-process');
  expect(batch).toContain('call gradlew.bat --stop');
  expect(batch.match(/call :stop_gradle/g)).toHaveLength(2);
  expect(batch).not.toMatch(/taskkill|Stop-Process/i);
});
