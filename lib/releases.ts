import fs from "node:fs";
import path from "node:path";

export type ReleaseAssetInfo = {
  name: string;
  url: string;
  apiAssetUrl?: string;
  sizeBytes: number;
  downloadCount: number;
  updatedAt: string;
};

export type LatestReleaseInfo = {
  version: string;
  tagName: string;
  name: string;
  publishedAt: string | null;
  htmlUrl: string;
  notes: string;
  windowsExe: ReleaseAssetInfo | null;
  windowsMsi: ReleaseAssetInfo | null;
  androidApk: ReleaseAssetInfo | null;
  allAssets: ReleaseAssetInfo[];
};

const GITHUB_REPO =
  process.env.NEXT_PUBLIC_GITHUB_REPO?.trim() || "ShariqYT/islamic_lib";

export const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases`;
export const GITHUB_LATEST_RELEASE_PAGE = `https://github.com/${GITHUB_REPO}/releases/latest`;
export const FALLBACK_RELEASE_VERSION = "1.0.0";

type GhAsset = {
  id?: number;
  name?: string;
  url?: string;
  browser_download_url?: string;
  size?: number;
  download_count?: number;
  updated_at?: string;
};

type GhRelease = {
  tag_name?: string;
  name?: string;
  published_at?: string;
  created_at?: string;
  html_url?: string;
  body?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GhAsset[];
};

type LocalManifest = {
  version?: string;
  tagName?: string;
  name?: string;
  publishedAt?: string;
  notes?: string;
  windowsExeName?: string;
  windowsMsiName?: string;
  androidApkName?: string;
};

export function normalizeVersion(tagOrVersion?: string | null): string {
  if (!tagOrVersion) return FALLBACK_RELEASE_VERSION;
  const cleaned = tagOrVersion.trim().replace(/^[vV]/, "");
  const match = cleaned.match(/(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
  return match?.[1] || cleaned || FALLBACK_RELEASE_VERSION;
}

function readLocalManifest(): LocalManifest {
  try {
    const file = path.join(process.cwd(), "public", "releases", "latest.json");
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, "utf8")) as LocalManifest;
    }
  } catch {
    // Ignore fs errors
  }
  return {};
}

function mapAsset(a: GhAsset): ReleaseAssetInfo | null {
  if (!a.name || !a.browser_download_url) return null;
  return {
    name: a.name,
    url: a.browser_download_url,
    apiAssetUrl: a.url,
    sizeBytes: typeof a.size === "number" ? a.size : 0,
    downloadCount: typeof a.download_count === "number" ? a.download_count : 0,
    updatedAt: a.updated_at ?? "",
  };
}

function pickAssets(assets: ReleaseAssetInfo[]) {
  const lower = assets.map((a) => ({ a, n: a.name.toLowerCase() }));

  const windowsExe =
    lower.find(
      ({ n }) =>
        n.endsWith(".exe") &&
        (n.includes("setup") || n.includes("windows") || n.includes("islamiclib")),
    )?.a ??
    lower.find(({ n }) => n.endsWith(".exe"))?.a ??
    null;

  const windowsMsi =
    lower.find(({ n }) => n.endsWith(".msi"))?.a ?? null;

  const androidApk =
    lower.find(({ n }) => n.endsWith(".apk") && n.includes("latest"))?.a ??
    lower.find(({ n }) => n.endsWith(".apk") && n.includes("release"))?.a ??
    lower.find(({ n }) => n.endsWith(".apk"))?.a ??
    null;

  return { windowsExe, windowsMsi, androidApk };
}

function parseRelease(rel: GhRelease, manifest: LocalManifest): LatestReleaseInfo {
  const version = normalizeVersion(rel.tag_name || rel.name || manifest.version);
  const tagName = rel.tag_name?.trim() || manifest.tagName || `v${version}`;
  const allAssets = (rel.assets ?? [])
    .map(mapAsset)
    .filter((x): x is ReleaseAssetInfo => x !== null);
  const { windowsExe, windowsMsi, androidApk } = pickAssets(allAssets);

  const envWin = process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL?.trim();
  const envApk = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim();
  const hasToken = Boolean(process.env.GITHUB_TOKEN?.trim());

  const resolveWinExe: ReleaseAssetInfo | null = windowsExe
    ? {
        ...windowsExe,
        url: hasToken ? "/api/releases/download/windows-exe" : windowsExe.url,
      }
    : envWin
      ? {
          name: manifest.windowsExeName || `IslamicLib-Windows-v${version}-Setup.exe`,
          url: envWin,
          sizeBytes: 0,
          downloadCount: 0,
          updatedAt: rel.published_at ?? "",
        }
      : {
          name: manifest.windowsExeName || "IslamicLib-Windows-Setup.exe",
          url: "/api/releases/download/windows-exe",
          sizeBytes: 0,
          downloadCount: 0,
          updatedAt: rel.published_at ?? manifest.publishedAt ?? "",
        };

  const resolveWinMsi: ReleaseAssetInfo | null = windowsMsi
    ? {
        ...windowsMsi,
        url: hasToken ? "/api/releases/download/windows-msi" : windowsMsi.url,
      }
    : {
        name: manifest.windowsMsiName || "IslamicLib-Windows.msi",
        url: "/api/releases/download/windows-msi",
        sizeBytes: 0,
        downloadCount: 0,
        updatedAt: rel.published_at ?? manifest.publishedAt ?? "",
      };

  const resolveApk: ReleaseAssetInfo | null = androidApk
    ? {
        ...androidApk,
        url: hasToken ? "/api/releases/download/android-apk" : androidApk.url,
      }
    : envApk
      ? {
          name: manifest.androidApkName || `IslamicLib-Android-v${version}.apk`,
          url: envApk,
          sizeBytes: 0,
          downloadCount: 0,
          updatedAt: rel.published_at ?? "",
        }
      : {
          name: manifest.androidApkName || "IslamicLib-Android-latest.apk",
          url: "/api/releases/download/android-apk",
          sizeBytes: 0,
          downloadCount: 0,
          updatedAt: rel.published_at ?? manifest.publishedAt ?? "",
        };

  return {
    version,
    tagName,
    name: rel.name?.trim() || manifest.name || `IslamicLib ${tagName}`,
    publishedAt: rel.published_at ?? rel.created_at ?? manifest.publishedAt ?? null,
    htmlUrl: rel.html_url || GITHUB_LATEST_RELEASE_PAGE,
    notes: (rel.body ?? manifest.notes ?? "").trim(),
    windowsExe: resolveWinExe,
    windowsMsi: resolveWinMsi,
    androidApk: resolveApk,
    allAssets,
  };
}

export async function fetchRawGithubRelease(): Promise<GhRelease | null> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "IslamicLib-Web",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const latestRes = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      { headers, next: { revalidate: 300 } },
    );
    if (latestRes.ok) {
      return (await latestRes.json()) as GhRelease;
    }
    const listRes = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=5`,
      { headers, next: { revalidate: 300 } },
    );
    if (listRes.ok) {
      const list = (await listRes.json()) as GhRelease[];
      const firstPublished = Array.isArray(list)
        ? list.find((r) => !r.draft)
        : undefined;
      if (firstPublished) return firstPublished;
    }
  } catch {
    // Fall back to local manifest
  }
  return null;
}

export async function getLatestRelease(): Promise<LatestReleaseInfo> {
  const manifest = readLocalManifest();
  const gh = await fetchRawGithubRelease();
  if (gh) {
    return parseRelease(gh, manifest);
  }
  return parseRelease({}, manifest);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} KB`;
}
