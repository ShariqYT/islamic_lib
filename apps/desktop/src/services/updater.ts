import { APP_VERSION } from "../lib/version";
import { apiBase } from "./api";

export const GITHUB_REPO = "ShariqYT/islamic_lib";
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const GITHUB_LATEST_RELEASE_URL = `https://github.com/${GITHUB_REPO}/releases/latest`;

export type UpdateCheckResult = {
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  name: string;
  publishedAt: string | null;
  notes: string;
  hasUpdate: boolean;
  releaseUrl: string;
  windowsInstallerUrl: string | null;
  windowsMsiUrl: string | null;
  androidApkUrl: string | null;
  checkedAt: number;
};

type GhAsset = {
  name?: string;
  browser_download_url?: string;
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
  const trimmed = raw.trim().replace(/^[vV]/, "");
  const m = trimmed.match(/(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
  return m?.[1] ?? (trimmed || APP_VERSION);
}

/** Returns > 0 if `a > b`, < 0 if `a < b`, 0 if equal. */
export function compareSemver(a: string, b: string): number {
  const [aCore, aPre] = cleanSemver(a).split("-", 2);
  const [bCore, bPre] = cleanSemver(b).split("-", 2);
  const pa = (aCore ?? "0.0.0").split(".").map((n) => parseInt(n, 10) || 0);
  const pb = (bCore ?? "0.0.0").split(".").map((n) => parseInt(n, 10) || 0);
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

function resolveDownloadUrl(url: string | null | undefined, base: string): string | null {
  if (!url) return null;
  if (url.startsWith("/")) return `${base}${url}`;
  return url;
}

function parseGithubRelease(rel: GhRelease): UpdateCheckResult {
  const latestVersion = cleanSemver(rel.tag_name ?? rel.name ?? APP_VERSION);
  const tagName = rel.tag_name?.trim() || `v${latestVersion}`;
  const assets = Array.isArray(rel.assets) ? rel.assets : [];

  const findAsset = (pred: (name: string) => boolean): string | null => {
    const found = assets.find(
      (a) => a.name && a.browser_download_url && pred(a.name.toLowerCase()),
    );
    return found?.browser_download_url ?? null;
  };

  const windowsInstallerUrl =
    findAsset((n) => n.endsWith(".exe") && (n.includes("setup") || n.includes("windows") || n.includes("islamiclib"))) ??
    findAsset((n) => n.endsWith(".exe"));
  const windowsMsiUrl = findAsset((n) => n.endsWith(".msi"));
  const androidApkUrl = findAsset((n) => n.endsWith(".apk"));

  return {
    currentVersion: APP_VERSION,
    latestVersion,
    tagName,
    name: rel.name?.trim() || `IslamicLib ${tagName}`,
    publishedAt: rel.published_at ?? null,
    notes: (rel.body ?? "").trim(),
    hasUpdate: compareSemver(latestVersion, APP_VERSION) > 0,
    releaseUrl: rel.html_url || GITHUB_LATEST_RELEASE_URL,
    windowsInstallerUrl,
    windowsMsiUrl,
    androidApkUrl,
    checkedAt: Date.now(),
  };
}

let cachedResult: UpdateCheckResult | null = null;

export function getLastUpdateCheck(): UpdateCheckResult | null {
  return cachedResult;
}

export async function checkForAppUpdates(): Promise<UpdateCheckResult> {
  const base = apiBase();

  // 1. Check live GitHub Releases API first (authoritative source of truth for
  // Windows .exe/.msi and Android .apk tags & release notes).
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      { headers, cache: "no-store" },
    );
    if (res.ok) {
      const data = (await res.json()) as GhRelease;
      cachedResult = parseGithubRelease(data);
      return cachedResult;
    }
  } catch {
    // Fall through to website endpoint if GitHub API is unreachable
  }

  // 2. Fallback: Query the IslamicLib website release endpoint
  if (base) {
    try {
      const res = await fetch(`${base}/api/releases/latest`, {
        cache: "no-store",
      });
      if (res.ok) {
        const raw = (await res.json()) as {
          version?: string;
          tagName?: string;
          name?: string;
          publishedAt?: string | null;
          notes?: string;
          htmlUrl?: string;
          windowsExe?: { url: string } | null;
          windowsMsi?: { url: string } | null;
          androidApk?: { url: string } | null;
          release?: {
            version?: string;
            tagName?: string;
            name?: string;
            publishedAt?: string | null;
            notes?: string;
            htmlUrl?: string;
            windowsExe?: { url: string } | null;
            windowsMsi?: { url: string } | null;
            androidApk?: { url: string } | null;
          };
        };
        const data = raw.release ?? raw;
        const latestVersion = cleanSemver(data.version ?? data.tagName ?? APP_VERSION);
        cachedResult = {
          currentVersion: APP_VERSION,
          latestVersion,
          tagName: data.tagName || `v${latestVersion}`,
          name: data.name || `IslamicLib v${latestVersion}`,
          publishedAt: data.publishedAt ?? null,
          notes: data.notes ?? "",
          hasUpdate: compareSemver(latestVersion, APP_VERSION) > 0,
          releaseUrl: data.htmlUrl || `${base}/app`,
          windowsInstallerUrl:
            resolveDownloadUrl(data.windowsExe?.url, base) ??
            `${base}/api/releases/download/windows-exe`,
          windowsMsiUrl:
            resolveDownloadUrl(data.windowsMsi?.url, base) ??
            `${base}/api/releases/download/windows-msi`,
          androidApkUrl:
            resolveDownloadUrl(data.androidApk?.url, base) ??
            `${base}/api/releases/download/android-apk`,
          checkedAt: Date.now(),
        };
        return cachedResult;
      }
    } catch {
      // Ignore
    }
  }

  cachedResult = {
    currentVersion: APP_VERSION,
    latestVersion: APP_VERSION,
    tagName: `v${APP_VERSION}`,
    name: `IslamicLib v${APP_VERSION}`,
    publishedAt: null,
    notes: "",
    hasUpdate: false,
    releaseUrl: base ? `${base}/app` : GITHUB_RELEASES_URL,
    windowsInstallerUrl: base ? `${base}/api/releases/download/windows-exe` : null,
    windowsMsiUrl: base ? `${base}/api/releases/download/windows-msi` : null,
    androidApkUrl: base ? `${base}/api/releases/download/android-apk` : null,
    checkedAt: Date.now(),
  };
  return cachedResult;
}
