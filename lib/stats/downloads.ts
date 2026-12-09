import "server-only";
import { connectToDatabase } from "@/lib/db/connect";
import { ReleaseDownloadModel } from "@/models/release-download";
import { downloadPlatform, downloadTotals } from "./downloads-policy";

export function releaseRepo() {
  const repo = process.env.NEXT_PUBLIC_GITHUB_REPO?.trim() || "ShariqYT/islamic_lib";
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("Invalid release repository.");
  return repo;
}
type Asset = { id: number; name: string; download_count: number; state: string };
type Release = { tag_name: string; draft: boolean; prerelease: boolean; assets: Asset[] };

/** Snapshot all currently visible release assets. $max makes retries safe and prevents stale reads reducing totals. */
export async function syncReleaseDownloads() {
  const repo = releaseRepo();
  const releases: Release[] = [];
  for (let page = 1; page <= 20; page++) {
    const token = process.env.GITHUB_TOKEN?.trim();
    const response = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "IslamicLib", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("GitHub release counts are unavailable.");
    const batch: unknown = await response.json();
    if (!Array.isArray(batch)) throw new Error("Unexpected GitHub response.");
    releases.push(...batch as Release[]);
    if (batch.length < 100) break;
    if (page === 20) throw new Error("Too many releases to snapshot safely.");
  }
  const observedAt = new Date();
  const records = releases.filter(release => !release.draft && !release.prerelease).flatMap(release =>
    (release.assets ?? []).flatMap(asset => {
      const platform = typeof asset.name === "string" ? downloadPlatform(asset.name) : null;
      if (!platform || asset.state !== "uploaded") return [];
      if (!Number.isSafeInteger(asset.id) || !Number.isSafeInteger(asset.download_count) || asset.download_count < 0 || !release.tag_name) throw new Error("Invalid asset count.");
      return [{ asset, platform, tag: release.tag_name }];
    }));
  await connectToDatabase();
  if (records.length) await ReleaseDownloadModel.init();
  if (records.length) await ReleaseDownloadModel.bulkWrite(records.map(({ asset, platform, tag }) => ({
    updateOne: { filter: { repo, assetId: asset.id }, update: { $set: { tag, name: asset.name, platform, observedAt }, $max: { count: asset.download_count }, $setOnInsert: { repo, assetId: asset.id } }, upsert: true },
  })));
  return { assets: records.length, observedAt };
}

export async function getDownloadTotals() {
  const rows = await ReleaseDownloadModel.find({ repo: releaseRepo() }).select("platform count observedAt").lean();
  const lastObserved = rows.reduce<Date | null>((last, row) => !last || row.observedAt > last ? row.observedAt : last, null);
  return { ...downloadTotals(rows), lastObserved };
}
