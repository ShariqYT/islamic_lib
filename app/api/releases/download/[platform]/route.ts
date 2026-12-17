import { NextResponse } from "next/server";
import { fetchGithubReleaseStateCached } from "@/lib/releases";

const noStore = { "Cache-Control": "private, no-store" };

/**
 * Direct download for a release asset.
 *
 * `?format=json` returns `{ ok, url }` so the page can disable a button and
 * show a message instead of navigating a visitor to a dead link. Without it the
 * route redirects a normal browser navigation to the asset itself.
 *
 * A missing asset, a private repository, or GitHub being unreachable all end in
 * a 404/409/503 with an explanation — never a redirect to an anchor on /app.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  const key = platform.toLowerCase();
  const wantsJson = new URL(request.url).searchParams.get("format") === "json";

  const fail = (status: number, error: string) =>
    wantsJson
      ? NextResponse.json({ ok: false, error }, { status, headers: noStore })
      : NextResponse.json({ error }, { status, headers: noStore });

  const envMap: Record<string, string | undefined> = {
    "windows-exe": process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL?.trim(),
    "windows-msi": process.env.NEXT_PUBLIC_WINDOWS_MSI_URL?.trim(),
    "android-apk": process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim(),
  };
  if (!(key in envMap) && !["windows-exe", "windows-msi", "android-apk"].includes(key)) {
    return fail(404, "Unknown download.");
  }

  // 1. Explicit env override, when the deployment pins a direct URL.
  const configured = envMap[key];
  if (configured && /^https:\/\//i.test(configured)) {
    if (wantsJson) return NextResponse.json({ ok: true, url: configured }, { headers: noStore });
    return NextResponse.redirect(configured, 302);
  }

  // 2. Resolve the asset from the latest GitHub release.
  const { release, error } = await fetchGithubReleaseStateCached();
  if (!release) {
    return error === "private-repo"
      ? fail(409, "The release repository is private, so this download is not publicly available.")
      : fail(503, "GitHub Releases could not be reached. Try again in a moment.");
  }

  const assets = Array.isArray(release.assets) ? release.assets : [];
  const asset = (() => {
    if (key === "windows-msi") return assets.find((a) => a.name?.toLowerCase().endsWith(".msi"));
    if (key === "windows-exe") {
      return (
        assets.find(
          (a) =>
            a.name?.toLowerCase().endsWith(".exe") &&
            (a.name.toLowerCase().includes("setup") ||
              a.name.toLowerCase().includes("windows") ||
              a.name.toLowerCase().includes("islamiclib")),
        ) ?? assets.find((a) => a.name?.toLowerCase().endsWith(".exe"))
      );
    }
    return (
      assets.find((a) => a.name?.toLowerCase().endsWith(".apk") && a.name.includes("latest")) ??
      assets.find((a) => a.name?.toLowerCase().endsWith(".apk"))
    );
  })();

  if (!asset?.browser_download_url) {
    return fail(404, "This file is not attached to the latest release yet.");
  }

  // 3. Private repositories: exchange the API asset URL for a short-lived
  // signed blob URL so the browser downloads it without a GitHub session.
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token && asset.url) {
    try {
      const assetRes = await fetch(asset.url, {
        headers: {
          Accept: "application/octet-stream",
          Authorization: `Bearer ${token}`,
          "User-Agent": "IslamicLib-Web",
        },
        redirect: "manual",
        cache: "no-store",
      });
      const signedLocation = assetRes.headers.get("location");
      if (!signedLocation) return fail(409, "GitHub did not authorise this download.");
      if (wantsJson) {
        return NextResponse.json({ ok: true, url: signedLocation }, { headers: noStore });
      }
      return NextResponse.redirect(signedLocation, 302);
    } catch {
      return fail(503, "GitHub could not prepare this download. Try again in a moment.");
    }
  }

  if (!asset.browser_download_url) {
    return fail(404, "This file is not publicly downloadable.");
  }
  if (wantsJson) {
    return NextResponse.json({ ok: true, url: asset.browser_download_url }, { headers: noStore });
  }
  return NextResponse.redirect(asset.browser_download_url, 302);
}
