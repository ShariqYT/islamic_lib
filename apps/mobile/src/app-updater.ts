import { getVersion } from '@tauri-apps/api/app';
import packageInfo from '../package.json';

export const ANDROID_RELEASES_URL = 'https://github.com/ShariqYT/islamic_lib/releases/latest';
const RELEASE_API_URL = 'https://api.github.com/repos/ShariqYT/islamic_lib/releases?per_page=100';
const MAX_APK_SIZE = 250 * 1024 * 1024;

type GithubAsset = { name?: string; browser_download_url?: string; digest?: string | null; size?: number };
type GithubRelease = {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string | null;
  assets?: GithubAsset[];
};

export type AndroidUpdateInfo = {
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  name: string;
  notes: string;
  publishedAt: string | null;
  releaseFound: boolean;
  releaseUrl: string;
  apkUrl: string | null;
  apkDigest: string | null;
  apkSize: number | null;
  hasUpdate: boolean;
};

let lastCheck: AndroidUpdateInfo | null = null;
let pendingCheck: { version: string; promise: Promise<AndroidUpdateInfo> } | null = null;

export function getLastAndroidUpdateCheck(): AndroidUpdateInfo | null { return lastCheck; }

export async function getInstalledVersion(): Promise<string> {
  try { return await getVersion(); }
  catch { return packageInfo.version; }
}

function parseVersion(value: string): [number, number, number] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function isNewer(candidate: string, installed: string): boolean {
  const latest = parseVersion(candidate);
  const current = parseVersion(installed);
  if (!latest || !current) return false;
  for (let index = 0; index < 3; index += 1) {
    if (latest[index] !== current[index]) return latest[index]! > current[index]!;
  }
  return false;
}

export function isTrustedAndroidApk(info: Pick<AndroidUpdateInfo, 'latestVersion' | 'apkUrl' | 'apkDigest' | 'apkSize'>): boolean {
  if (!parseVersion(info.latestVersion) || !info.apkUrl || !info.apkDigest || !Number.isSafeInteger(info.apkSize) || !info.apkSize || info.apkSize > MAX_APK_SIZE) return false;
  try {
    const url = new URL(info.apkUrl);
    const expectedPrefix = `/ShariqYT/islamic_lib/releases/download/v${info.latestVersion}/`;
    const validName = url.pathname === `${expectedPrefix}IslamicLib-Tauri-Android-latest.apk` || url.pathname === `${expectedPrefix}IslamicLib-Tauri-Android-v${info.latestVersion}-arm64.apk`;
    return url.protocol === 'https:' && url.hostname === 'github.com' && !url.username && !url.password && !url.port && !url.search && !url.hash && validName && /^sha256:[a-f0-9]{64}$/i.test(info.apkDigest);
  } catch { return false; }
}

async function fetchAndroidUpdate(currentVersion: string): Promise<AndroidUpdateInfo> {
  const response = await fetch(RELEASE_API_URL, {
    cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!response.ok) throw new Error(response.status === 403 ? 'Update checks are temporarily limited. Please try again later.' : 'Could not check for updates. Try again when you have a connection.');

  const releases = await response.json() as GithubRelease[];
  const candidates = releases.flatMap((release) => {
    const tagName = release.tag_name?.trim() ?? '';
    const versionMatch = /^v(\d+\.\d+\.\d+)$/.exec(tagName);
    if (!versionMatch) return [];
    const latestVersion = versionMatch[1]!;
    const asset = (release.assets ?? []).find((item) =>
      (item.name === 'IslamicLib-Tauri-Android-latest.apk' || item.name === `IslamicLib-Tauri-Android-v${latestVersion}-arm64.apk`) && Boolean(item.browser_download_url),
    );
    return asset ? [{ release, tagName, latestVersion, asset }] : [];
  });
  candidates.sort((left, right) => {
    const a = parseVersion(left.latestVersion)!;
    const b = parseVersion(right.latestVersion)!;
    return b[0] - a[0] || b[1] - a[1] || b[2] - a[2];
  });
  const candidate = candidates[0];
  if (!candidate) return {
    currentVersion,
    latestVersion: currentVersion,
    tagName: '',
    name: 'IslamicLib for Android',
    notes: '',
    publishedAt: null,
    releaseFound: false,
    releaseUrl: ANDROID_RELEASES_URL,
    apkUrl: null,
    apkDigest: null,
    apkSize: null,
    hasUpdate: false,
  };
  const { release, tagName, latestVersion, asset } = candidate;
  const releaseUrl = `https://github.com/ShariqYT/islamic_lib/releases/tag/${tagName}`;
  const result: AndroidUpdateInfo = {
    currentVersion,
    latestVersion,
    tagName,
    name: release.name?.trim() || `IslamicLib ${tagName}`,
    notes: (release.body ?? '').slice(0, 40_000).trim(),
    publishedAt: release.published_at ?? null,
    releaseFound: true,
    releaseUrl,
    apkUrl: asset?.browser_download_url ?? null,
    apkDigest: asset?.digest ?? null,
    apkSize: typeof asset?.size === 'number' ? asset.size : null,
    hasUpdate: isNewer(latestVersion, currentVersion),
  };
  if (result.apkUrl && !isTrustedAndroidApk(result)) {
    result.apkUrl = null;
    result.apkDigest = null;
    result.apkSize = null;
  }
  return result;
}

export function checkForAndroidUpdate(currentVersion: string): Promise<AndroidUpdateInfo> {
  if (pendingCheck?.version === currentVersion) return pendingCheck.promise;
  const promise = fetchAndroidUpdate(currentVersion).then((result) => {
    lastCheck = result;
    return result;
  }).finally(() => {
    if (pendingCheck?.promise === promise) pendingCheck = null;
  });
  pendingCheck = { version: currentVersion, promise };
  return promise;
}
