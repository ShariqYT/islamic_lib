import fs from "node:fs";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";

export type ReleaseAssetInfo = {
  name: string;
  url: string;
  apiAssetUrl?: string;
  /** GitHub URL and digest are used by native apps to verify release downloads. */
  browserDownloadUrl?: string;
  digest?: string | null;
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
  /** Null when the latest release does not actually ship the asset. */
  windowsExe: ReleaseAssetInfo | null;
  windowsMsi: ReleaseAssetInfo | null;
  androidApk: ReleaseAssetInfo | null;
  allAssets: ReleaseAssetInfo[];
  /**
   * Why the release metadata could not be read (`null` when it could).
   * `private-repo` means GitHub answered 401/403/404 — the release is not
   * publicly downloadable, so no download button may be offered.
   */
  unavailable: "private-repo" | "offline" | null;
};

export type GithubReleaseState = {
  release: GhRelease | null;
  error: "private-repo" | "offline" | null;
};

const GITHUB_REPO =
  process.env.NEXT_PUBLIC_GITHUB_REPO?.trim() || "ShariqYT/islamic_lib";

export const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases`;
export const GITHUB_LATEST_RELEASE_PAGE = `https://github.com/${GITHUB_REPO}/releases/latest`;
export const FALLBACK_RELEASE_VERSION = "2.0.0";

type GhAsset = {
  id?: number;
  name?: string;
  url?: string;
  browser_download_url?: string;
  digest?: string | null;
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
    browserDownloadUrl: a.browser_download_url,
    digest: typeof a.digest === "string" && /^sha256:[a-f0-9]{64}$/i.test(a.digest) ? a.digest : null,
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
    lower.find(({ n }) => n === "islamiclib-tauri-android-latest.apk")?.a ??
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

  /**
   * Assets are only offered when they are really attached to the release.
   * Earlier versions synthesised `/api/releases/download/...` URLs and file
   * names for assets that did not exist, so the button led to a 404 or an
   * anchor jump instead of a file. An explicit env override still counts, but
   * a bare manifest name does not.
   */
  const resolveWinExe: ReleaseAssetInfo | null = windowsExe
    ? { ...windowsExe, url: hasToken ? "/api/releases/download/windows-exe" : windowsExe.url }
    : envWin
      ? {
          name: manifest.windowsExeName || `IslamicLib-Windows-v${version}-Setup.exe`,
          url: envWin,
          sizeBytes: 0,
          downloadCount: 0,
          updatedAt: rel.published_at ?? "",
        }
      : null;

  const resolveWinMsi: ReleaseAssetInfo | null = windowsMsi
    ? { ...windowsMsi, url: hasToken ? "/api/releases/download/windows-msi" : windowsMsi.url }
    : null;

  const resolveApk: ReleaseAssetInfo | null = androidApk
    ? { ...androidApk, url: hasToken ? "/api/releases/download/android-apk" : androidApk.url }
    : envApk
      ? {
          name: manifest.androidApkName || `IslamicLib-Android-v${version}.apk`,
          url: envApk,
          sizeBytes: 0,
          downloadCount: 0,
          updatedAt: rel.published_at ?? "",
        }
      : null;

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
    unavailable: null,
  };
}

export async function fetchRawGithubRelease(): Promise<GhRelease | null> {
  return (await fetchGithubReleaseState()).release;
}

/**
 * Release metadata is cached with `use cache` for hours: the /app page and the
 * download route then answer from the data cache instead of calling GitHub on
 * every request (and each GitHub call is itself revalidated every 5 minutes).
 * One Fluid Active CPU invocation covers every visitor in the window.
 */
export const RELEASE_CACHE_TAG = "github-release";

/** Like `fetchRawGithubRelease`, but says *why* no release could be read. */
export async function fetchGithubReleaseState(): Promise<GithubReleaseState> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "IslamicLib-Web",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    // Bound both GitHub requests and response reads so a stalled network cannot
    // keep a streamed page open indefinitely.
    const signal = AbortSignal.timeout(8_000);
    const latestRes = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      { headers, signal, next: { revalidate: 300, tags: [RELEASE_CACHE_TAG] } },
    );
    if (latestRes.ok) {
      return { release: (await latestRes.json()) as GhRelease, error: null };
    }
    // 401/403/404 means the repo (or its releases) is not publicly readable;
    // 5xx/429 means GitHub is unavailable right now.
    const privateRepo = [401, 403, 404].includes(latestRes.status);
    const listRes = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=5`,
      { headers, signal, next: { revalidate: 300, tags: [RELEASE_CACHE_TAG] } },
    );
    if (listRes.ok) {
      const list = (await listRes.json()) as GhRelease[];
      const firstPublished = Array.isArray(list)
        ? list.find((r) => !r.draft)
        : undefined;
      if (firstPublished) return { release: firstPublished, error: null };
    }
    return { release: null, error: privateRepo ? "private-repo" : "offline" };
  } catch {
    return { release: null, error: "offline" };
  }
}

export async function getLatestRelease(): Promise<LatestReleaseInfo> {
  const manifest = readLocalManifest();
  const { release, error } = await fetchGithubReleaseState();
  // Even in the offline / private-repo case the local manifest supplies the
  // version and notes; it no longer supplies a download URL.
  return { ...parseRelease(release ?? {}, manifest), unavailable: error };
}

/**
 * Cached entry points used by pages and routes.
 *
 * GitHub is consulted at most once per cache window, so a burst of visitors (or
 * a crawler hitting /app and the download links) costs one invocation instead
 * of one per request. The uncached functions stay available for tests and for
 * the update checker, which needs a fresh answer.
 */
export async function getLatestReleaseCached(): Promise<LatestReleaseInfo> {
  "use cache";
  cacheLife("hours");
  cacheTag(RELEASE_CACHE_TAG);
  return getLatestRelease();
}

export async function fetchGithubReleaseStateCached(): Promise<GithubReleaseState> {
  "use cache";
  cacheLife("hours");
  cacheTag(RELEASE_CACHE_TAG);
  return fetchGithubReleaseState();
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} KB`;
}
