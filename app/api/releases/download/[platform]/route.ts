import { NextResponse } from "next/server";
import {
  fetchRawGithubRelease,
  GITHUB_LATEST_RELEASE_PAGE,
  GITHUB_RELEASES_PAGE,
} from "@/lib/releases";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  const key = platform.toLowerCase();

  // 1. Explicit env var override if configured
  if (key === "windows-exe" && process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL?.trim()) {
    return NextResponse.redirect(process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL.trim(), 302);
  }
  if (key === "android-apk" && process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim()) {
    return NextResponse.redirect(process.env.NEXT_PUBLIC_ANDROID_APK_URL.trim(), 302);
  }

  // 2. Inspect latest GitHub Release assets
  const rel = await fetchRawGithubRelease();
  const assets = Array.isArray(rel?.assets) ? rel.assets : [];

  const matchAsset = () => {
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
    if (key === "windows-msi") {
      return assets.find((a) => a.name?.toLowerCase().endsWith(".msi"));
    }
    if (key === "android-apk") {
      return (
        assets.find(
          (a) =>
            a.name?.toLowerCase().endsWith(".apk") &&
            a.name.toLowerCase().includes("latest"),
        ) ?? assets.find((a) => a.name?.toLowerCase().endsWith(".apk"))
      );
    }
    return undefined;
  };

  const asset = matchAsset();
  const token = process.env.GITHUB_TOKEN?.trim();

  // If GITHUB_TOKEN is available and we have the API asset URL, resolve a signed
  // temporary blob URL from GitHub so private-repo assets download in any browser.
  if (asset?.url && token) {
    try {
      const assetRes = await fetch(asset.url, {
        headers: {
          Accept: "application/octet-stream",
          Authorization: `Bearer ${token}`,
          "User-Agent": "IslamicLib-Web",
        },
        redirect: "manual",
      });
      const signedLocation = assetRes.headers.get("location");
      if (signedLocation) {
        return NextResponse.redirect(signedLocation, 302);
      }
    } catch {
      // Fall through to browser_download_url
    }
  }

  if (asset?.browser_download_url) {
    return NextResponse.redirect(asset.browser_download_url, 302);
  }

  // 3. Direct latest-release asset path fallback (verified via HEAD so a visitor
  // never lands on an unauthenticated GitHub 404 screen).
  const repo = process.env.NEXT_PUBLIC_GITHUB_REPO?.trim() || "ShariqYT/islamic_lib";
  const candidateMap: Record<string, string> = {
    "windows-exe": `https://github.com/${repo}/releases/latest/download/IslamicLib-Windows-Setup.exe`,
    "windows-msi": `https://github.com/${repo}/releases/latest/download/IslamicLib-Windows.msi`,
    "android-apk": `https://github.com/${repo}/releases/latest/download/IslamicLib-Android-latest.apk`,
  };
  const candidate = candidateMap[key];
  if (candidate) {
    try {
      const probe = await fetch(candidate, { method: "HEAD", redirect: "manual" });
      if (probe.status === 200 || probe.status === 301 || probe.status === 302) {
        return NextResponse.redirect(candidate, 302);
      }
    } catch {
      // Fall through to /app
    }
  }

  return NextResponse.redirect(new URL("/app#app-steps-title", _req.url), 302);
}
