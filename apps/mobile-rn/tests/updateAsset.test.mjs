import { describe, expect, it } from 'vitest';
import { isTrustedApkMetadata } from '../src/updateAsset';

const url = 'https://github.com/ShariqYT/islamic_lib/releases/download/v1.2.0/IslamicLib-Android-v1.2.0.apk';
const digest = `sha256:${'a'.repeat(64)}`;
describe('Android installer metadata', () => {
  it('accepts a bounded official release with a SHA-256', () => {
    expect(isTrustedApkMetadata(url, digest, 12345)).toBe(true);
    expect(isTrustedApkMetadata(url.replace('IslamicLib-Android-v1.2.0.apk', 'IslamicLib-Android-latest.apk'), digest, 12345)).toBe(true);
    expect(isTrustedApkMetadata(url.replace('v1.2.0.apk', 'v1.3.0.apk'), digest, 12345)).toBe(false);
  });
  it('rejects untrusted hosts, modified paths, credentials, and query strings', () => {
    for (const bad of [url.replace('github.com', 'github.com.evil.test'), url.replace('https:', 'http:'), url.replace('islamic_lib', 'other'), url.replace('IslamicLib-Android-v1.2.0.apk', 'other.apk'), url + '?x=1', url.replace('github.com', 'user@github.com')]) {
      expect(isTrustedApkMetadata(bad, digest, 12345)).toBe(false);
    }
  });
  it('rejects missing or malformed integrity metadata and oversized downloads', () => {
    expect(isTrustedApkMetadata(url, null, 12345)).toBe(false);
    expect(isTrustedApkMetadata(url, 'sha256:abcd', 12345)).toBe(false);
    expect(isTrustedApkMetadata(url, digest, 0)).toBe(false);
    expect(isTrustedApkMetadata(url, digest, 250 * 1024 * 1024 + 1)).toBe(false);
  });
});
