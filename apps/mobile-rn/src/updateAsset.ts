/** Only public GitHub release APKs with a size and SHA-256 may be installed. */
export function isTrustedApkMetadata(url: string | null, digest: string | null, size: number | null): boolean {
  let parsed: URL;
  try { parsed = new URL(url ?? ''); } catch { return false; }
  return parsed.protocol === 'https:' && parsed.hostname === 'github.com' && !parsed.username &&
    !parsed.password && !parsed.port && !parsed.search && !parsed.hash &&
    /^\/ShariqYT\/islamic_lib\/releases\/download\/v(\d+\.\d+\.\d+)\/IslamicLib-Android-(?:latest|v\1)\.apk$/.test(parsed.pathname) &&
    /^sha256:[a-f0-9]{64}$/i.test(digest ?? '') && Number.isSafeInteger(size) &&
    size !== null && size > 0 && size <= 250 * 1024 * 1024;
}
