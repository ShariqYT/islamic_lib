import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

function ignored(path: string): boolean {
  try { execFileSync('git', ['check-ignore', '--no-index', '-q', '--', path]); return true; }
  catch { return false; }
}

describe('repository ignore policy', () => {
  it('excludes generated, local and sensitive files from all platforms', () => {
    for (const path of [
      '.next/cache/test', 'node_modules/package/index.js', '.env.local', 'dist-releases/release.apk',
      'apps/desktop/node_modules/package/index.js', 'apps/desktop/dist/index.html', 'apps/desktop/src-tauri/target/release/app.exe',
      'apps/mobile/dist/index.html', 'apps/mobile/src-tauri/gen/android/gradlew',
      'apps/mobile/src-tauri/tauri-plugin-playback/android/build/intermediates/app.jar',
      'apps/mobile/src-tauri/tauri-plugin-playback/android/.gradle/cache',
      'apps/mobile/src-tauri/gen/android/local.properties', 'private/release.keystore', 'private/signing.p12',
    ]) expect(ignored(path), path).toBe(true);
  });
  it('keeps source, lockfiles and example environment settings trackable', () => {
    for (const path of [
      '.env.example', 'apps/mobile/package-lock.json', 'apps/desktop/package-lock.json',
      'apps/mobile/src-tauri/Cargo.lock', 'apps/mobile/src-tauri/tauri-plugin-playback/android/build.gradle.kts',
      'apps/mobile/src-tauri/tauri-plugin-playback/android/src/main/AndroidManifest.xml',
      'app/page.tsx', 'public/releases/latest.json',
    ]) expect(ignored(path), path).toBe(false);
  });
});
