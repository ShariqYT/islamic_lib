import { BASE } from './api';

export const APP_VERSION = '1.2.0';
export const GITHUB_REPO = 'ShariqYT/islamic_lib';
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const GITHUB_LATEST_RELEASE_URL = `https://github.com/${GITHUB_REPO}/releases/latest`;

export type MobileUpdateCheckResult = {
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  name: string;
  publishedAt: string | null;
  notes: string;
  hasUpdate: boolean;
  releaseUrl: string;
  androidApkUrl: string | null;
  androidApkDigest: string | null;
  androidApkSize: number | null;
  checkedAt: number;
};

type GhAsset = {
  name?: string;
  browser_download_url?: string;
  digest?: string | null;
  size?: number;
};

type GhRelease = {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  assets?: GhAsset[];
};

export function cleanSemver(raw?: string | null): string {
  if (!raw) return APP_VERSION;
  const trimmed = raw.trim().replace(/^[vV]/, '');
  const m = trimmed.match(/(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
  return m?.[1] ?? (trimmed || APP_VERSION);
}

export function compareSemver(a: string, b: string): number {
  const [aCore, aPre] = cleanSemver(a).split('-', 2);
  const [bCore, bPre] = cleanSemver(b).split('-', 2);
  const pa = (aCore ?? '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = (bCore ?? '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da - db;
  }
  if (!aPre && bPre) return 1;
  if (aPre && !bPre) return -1;
  if (aPre && bPre) return aPre.localeCompare(bPre);
  return 0;
}

function resolveUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('/')) return `${BASE}${url}`;
  return url;
}

function parseRelease(rel: GhRelease): MobileUpdateCheckResult {
  const latestVersion = cleanSemver(rel.tag_name ?? rel.name ?? APP_VERSION);
  const tagName = rel.tag_name?.trim() || `v${latestVersion}`;
  const assets = Array.isArray(rel.assets) ? rel.assets : [];

  // Only the published Android installer, never an arbitrary APK in a release.
  const apk = assets.find((a) => a.name === 'IslamicLib-Android-latest.apk' && !!a.browser_download_url)
    ?? assets.find((a) => a.name === `IslamicLib-Android-v${latestVersion}.apk` && !!a.browser_download_url);

  return {
    currentVersion: APP_VERSION,
    latestVersion,
    tagName,
    name: rel.name?.trim() || `IslamicLib ${tagName}`,
    publishedAt: rel.published_at ?? null,
    notes: (rel.body ?? '').trim(),
    hasUpdate: compareSemver(latestVersion, APP_VERSION) > 0,
    releaseUrl: rel.html_url || `${BASE}/app`,
    // Only an asset that exists in the fetched release is offered; otherwise
    // the update sheet explains that the APK is not published yet instead of
    // pointing at a download that cannot succeed.
    androidApkUrl: apk?.browser_download_url ?? null,
    androidApkDigest: apk?.digest ?? null,
    androidApkSize: apk?.size ?? null,
    checkedAt: Date.now(),
  };
}

let cachedCheck: MobileUpdateCheckResult | null = null;

export function getLastMobileUpdateCheck(): MobileUpdateCheckResult | null {
  return cachedCheck;
}

export async function checkForMobileUpdates(): Promise<MobileUpdateCheckResult> {
  // 1. Check live GitHub Releases API first (authoritative source of truth for
  // Android .apk tags & release notes).
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      { headers },
    );
    if (res.ok) {
      const data = (await res.json()) as GhRelease;
      cachedCheck = parseRelease(data);
      return cachedCheck;
    }
  } catch {
    // Fall through to website endpoint if GitHub API is unreachable
  }

  // 2. Fallback: Check IslamicLib website /api/releases/latest
  try {
    const res = await fetch(`${BASE}/api/releases/latest`);
    if (res.ok) {
      const raw = (await res.json()) as {
        version?: string;
        tagName?: string;
        name?: string;
        publishedAt?: string | null;
        notes?: string;
        htmlUrl?: string;
        androidApk?: { url: string } | null;
        release?: {
          version?: string;
          tagName?: string;
          name?: string;
          publishedAt?: string | null;
          notes?: string;
          htmlUrl?: string;
          androidApk?: { url: string } | null;
        };
      };
      const data = raw.release ?? raw;
      const latestVersion = cleanSemver(data.version ?? data.tagName ?? APP_VERSION);
      cachedCheck = {
        currentVersion: APP_VERSION,
        latestVersion,
        tagName: data.tagName || `v${latestVersion}`,
        name: data.name || `IslamicLib v${latestVersion}`,
        publishedAt: data.publishedAt ?? null,
        notes: data.notes ?? '',
        hasUpdate: compareSemver(latestVersion, APP_VERSION) > 0,
        releaseUrl: data.htmlUrl || `${BASE}/app`,
        androidApkUrl: resolveUrl(data.androidApk?.url),
        androidApkDigest: null,
        androidApkSize: null,
        checkedAt: Date.now(),
      };
      return cachedCheck;
    }
  } catch {
    // Ignore
  }

  cachedCheck = {
    currentVersion: APP_VERSION,
    latestVersion: APP_VERSION,
    tagName: `v${APP_VERSION}`,
    name: `IslamicLib v${APP_VERSION}`,
    publishedAt: null,
    notes: '',
    hasUpdate: false,
    releaseUrl: `${BASE}/app`,
    androidApkUrl: null,
    androidApkDigest: null,
    androidApkSize: null,
    checkedAt: Date.now(),
  };
  return cachedCheck;
}
