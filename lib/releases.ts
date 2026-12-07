/**
 * GitHub Releases integration for IslamicLib (Desktop + Android).
 *
 * Fetches the latest published release from `ShariqYT/islamic_lib` on GitHub
 * (with ISR revalidation so publishing a new GitHub Release updates the
 * website download page and `/api/releases/latest` automatically without
 * redeploying the website).
 */

export const GITHUB_REPO =
  process.env.NEXT_PUBLIC_GITHUB_REPO?.trim() || "ShariqYT/islamic_lib";
export const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases`;
export const FALLBACK_APP_VERSION = "1.0.0";

export interface ReleaseAssetInfo {
  name: string;
  url: string;
  sizeBytes: number;
  downloadCount: number;
  contentType: string;
}

export interface LatestReleaseInfo {
  version: string;
  tagName: string;
  name: string;
  publishedAt: string | null;
  htmlUrl: string;
  notes: string;
  windowsExe: ReleaseAssetInfo | null;
  windowsMsi: ReleaseAssetInfo | null;
  androidApk: ReleaseAssetInfo | null;
  assets: ReleaseAssetInfo[];
}

export function normalizeVersion(tagOrVersion: string): string {
  return tagOrVersion.trim().replace(/^v/i, "") || FALLBACK_APP_VERSION;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} KB`;
}

interface GithubAssetRaw {
  name?: string;
  browser_download_url?: string;
  size?: number;
  download_count?: number;
  content_type?: string;
}

interface GithubReleaseRaw {
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  created_at?: string;
  html_url?: string;
  draft?: boolean;
  assets?: GithubAssetRaw[];
}

function parseRelease(raw: GithubReleaseRaw): LatestReleaseInfo {
  const tagName = raw.tag_name?.trim() || `v${FALLBACK_APP_VERSION}`;
  const version = normalizeVersion(tagName);
  const assets: ReleaseAssetInfo[] = Array.isArray(raw.assets)
    ? raw.assets
        .filter((a) => Boolean(a?.name && a?.browser_download_url))
        .map((a) => ({
          name: String(a.name),
          url: String(a.browser_download_url),
          sizeBytes: Number(a.size) || 0,
          downloadCount: Number(a.download_count) || 0,
          contentType: String(a.content_type || "application/octet-stream"),
        }))
    : [];

  const windowsExe =
    assets.find((a) => /\.exe$/i.test(a.name)) ?? null;
  const windowsMsi =
    assets.find((a) => /\.msi$/i.test(a.name)) ?? null;
  const androidApk =
    assets.find((a) => /\.apk$/i.test(a.name)) ?? null;

  return {
    version,
    tagName,
    name: raw.name?.trim() || `IslamicLib ${tagName}`,
    publishedAt: raw.published_at || raw.created_at || null,
    htmlUrl: raw.html_url || `${GITHUB_RELEASES_PAGE}/latest`,
    notes:
      raw.body?.trim() ||
      "Production release for Windows Desktop (NSIS .exe & .msi) and Android (.apk) — featuring 5-band Equalizer, 6-mode live Visualizer, synced lyrics, offline downloads, Qur'an reader, worship tools, and cross-device library sync.",
    windowsExe,
    windowsMsi,
    androidApk,
    assets,
  };
}

export function fallbackRelease(): LatestReleaseInfo {
  const envWin = process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL?.trim();
  const envApk = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim();
  return {
    version: FALLBACK_APP_VERSION,
    tagName: `v${FALLBACK_APP_VERSION}`,
    name: `IslamicLib v${FALLBACK_APP_VERSION}`,
    publishedAt: null,
    htmlUrl: GITHUB_RELEASES_PAGE,
    notes:
      "Production release for Windows Desktop (NSIS .exe & .msi) and Android (.apk) — featuring 5-band Equalizer, 6-mode live Visualizer, synced lyrics, offline downloads, Qur'an reader, worship tools, and cross-device library sync.",
    windowsExe: envWin
      ? {
          name: "IslamicLib-Windows-Setup.exe",
          url: envWin,
          sizeBytes: 0,
          downloadCount: 0,
          contentType: "application/vnd.microsoft.portable-executable",
        }
      : null,
    windowsMsi: null,
    androidApk: envApk
      ? {
          name: "IslamicLib-Android-latest.apk",
          url: envApk,
          sizeBytes: 0,
          downloadCount: 0,
          contentType: "application/vnd.android.package-archive",
        }
      : null,
    assets: [],
  };
}

export async function getLatestRelease(): Promise<LatestReleaseInfo> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "IslamicLib-Web/1.0",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      {
        headers,
        next: { revalidate: 300 },
      },
    );
    if (res.ok) {
      const data = (await res.json()) as GithubReleaseRaw;
      return mergeEnvOverrides(parseRelease(data));
    }
    // If /releases/latest is 404 (e.g. only pre-releases exist), check /releases
    const listRes = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=5`,
      {
        headers,
        next: { revalidate: 300 },
      },
    );
    if (listRes.ok) {
      const list = (await listRes.json()) as GithubReleaseRaw[];
      const first = Array.isArray(list) ? list.find((r) => !r.draft) : undefined;
      if (first) return mergeEnvOverrides(parseRelease(first));
    }
  } catch {
    /* network unavailable or rate-limited — return fallback */
  }
  return fallbackRelease();
}

function mergeEnvOverrides(info: LatestReleaseInfo): LatestReleaseInfo {
  const envWin = process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL?.trim();
  const envApk = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim();
  return {
    ...info,
    windowsExe:
      info.windowsExe ??
      (envWin
        ? {
            name: "IslamicLib-Windows-Setup.exe",
            url: envWin,
            sizeBytes: 0,
            downloadCount: 0,
            contentType: "application/vnd.microsoft.portable-executable",
          }
        : null),
    androidApk:
      info.androidApk ??
      (envApk
        ? {
            name: "IslamicLib-Android-latest.apk",
            url: envApk,
            sizeBytes: 0,
            downloadCount: 0,
            contentType: "application/vnd.android.package-archive",
          }
        : null),
  };
}
