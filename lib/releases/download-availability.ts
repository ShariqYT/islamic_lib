/**
 * Download availability for the /app page.
 *
 * Rules:
 * 1. Only an asset that actually exists in the *latest* release can be
 *    offered. The old code synthesised `/api/releases/download/...` URLs and a
 *    fallback tag whenever GitHub was unreachable or the repo was private,
 *    which produced buttons that silently bounced to `/app#app-steps-title`
 *    (or a GitHub 404) instead of a file.
 * 2. When no real asset is available the UI must disable the button and show a
 *    message explaining why — never a dead link.
 * 3. Windows recommends the NSIS .exe; the MSI is the alternative.
 * 4. Downloads go to the same browser tab (`download` attribute + no
 *    `target="_blank"`), so the file lands in this browser instead of opening a
 *    second window that some browsers block.
 */

export type WindowsPreference = "msi" | "exe";

/** The recommended Windows package is the NSIS setup. */
export const RECOMMENDED_WINDOWS_FORMAT: WindowsPreference = "exe";

/** Use the available format, rather than linking to a missing recommended asset. */
export function selectWindowsFormat(hasExe: boolean, hasMsi: boolean): WindowsPreference {
  if (hasExe) return "exe";
  if (hasMsi) return "msi";
  return RECOMMENDED_WINDOWS_FORMAT;
}

const CATALOG_HOST = (() => {
  try {
    return new URL(process.env.AUTH_URL ?? "https://islamiclib.vercel.app").hostname;
  } catch {
    return "islamiclib.vercel.app";
  }
})();

/**
 * True when a URL is something the browser may treat as a download: same-site
 * API path or an https GitHub asset. Anything else (javascript:, data:, other
 * hosts) is rejected so a tampered manifest cannot inject a link.
 */
export function isSafeDownloadUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith("/api/releases/download/")) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return host === "github.com" || host === CATALOG_HOST || host.endsWith(".githubusercontent.com");
  } catch {
    return false;
  }
}

export type DownloadAvailability = {
  /** A direct, same-tab download is available. */
  enabled: boolean;
  url: string | null;
  /** Short reason shown under a disabled button. */
  reason: string | null;
};

export function describeUnavailable(kind: "windows" | "android", privateRepo: boolean): string {
  if (privateRepo) {
    return "The release repository is private, so this download cannot be verified. Open the GitHub Releases page from an account with access.";
  }
  return kind === "windows"
    ? "No verified Windows installer (.msi / .exe) is attached to the latest release yet. Check back after the next publish."
    : "No verified Android APK is attached to the latest release yet. Check back after the next publish.";
}

/**
 * Decide whether a platform download can be offered.
 * `asset` is null when the latest release does not carry it — even if the
 * local manifest lists a file name, nothing is downloadable.
 */
export function resolveDownload(input: {
  url: string | null | undefined;
  assetPresent: boolean;
  privateRepo: boolean;
  kind: "windows" | "android";
}): DownloadAvailability {
  const reason = describeUnavailable(input.kind, input.privateRepo);
  // A private repository is the first blocker: an unauthenticated visitor can
  // never complete the download, even if an asset URL exists.
  if (input.privateRepo) return { enabled: false, url: null, reason };
  if (!input.assetPresent || !input.url) return { enabled: false, url: null, reason };
  if (!isSafeDownloadUrl(input.url)) return { enabled: false, url: null, reason };
  return { enabled: true, url: input.url, reason: null };
}
