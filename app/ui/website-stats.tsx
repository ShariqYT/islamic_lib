import { getWebsiteStats } from "@/lib/stats/site";
import { getLatestReleaseCached, type LatestReleaseInfo } from "@/lib/releases";

type Stats = Awaited<ReturnType<typeof getWebsiteStats>>;
function number(value: number) { return new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(value); }

export function WebsiteStatsView({ stats, latest, detailed = false }: { stats: Stats | null; latest?: LatestReleaseInfo | null; detailed?: boolean }) {
  const saved = !!stats?.downloads.lastObserved;
  const apk = latest && !latest.unavailable ? latest.androidApk : null;
  const exe = latest && !latest.unavailable ? latest.windowsExe : null;
  const msi = latest && !latest.unavailable ? latest.windowsMsi : null;
  const downloadsHint = saved ? "Recorded GitHub asset downloads" : "Current release assets only; saved history unavailable";
  const cards: Array<{ label: string; value: number | null; hint: string }> = [
    { label: "Android downloads", value: saved ? stats!.downloads.android : apk?.downloadCount ?? null, hint: downloadsHint },
    { label: "Windows downloads", value: saved ? stats!.downloads.windows : exe || msi ? (exe?.downloadCount ?? 0) + (msi?.downloadCount ?? 0) : null, hint: downloadsHint },
    ...(detailed ? [
      { label: "Windows EXE", value: saved ? stats!.downloads.windowsExe : exe?.downloadCount ?? null, hint: downloadsHint },
      { label: "Windows MSI", value: saved ? stats!.downloads.windowsMsi : msi?.downloadCount ?? null, hint: downloadsHint },
    ] : []),
    { label: "Qualifying plays", value: stats?.plays ?? null, hint: "Recorded signed-in listening" },
    { label: "Listening hours", value: stats?.hours ?? null, hint: "Time across qualifying plays" },
    { label: "Registered users", value: stats?.users ?? null, hint: "Currently active accounts" },
    { label: "Visitors", value: stats?.visitors ?? null, hint: "Approximate browsers since tracking began" },
    { label: "Recordings", value: stats?.recordings ?? null, hint: "Currently published" },
    { label: "Artists", value: stats?.artists ?? null, hint: "Currently published" },
    { label: "Albums", value: stats?.albums ?? null, hint: "Currently published" },
    { label: "Playlists", value: stats?.playlists ?? null, hint: "Public and active" },
  ];
  return <>
    {!stats && <p role="status" className="website-stats-note">Some statistics are unavailable because the database could not be reached. No values have been estimated.</p>}
    <div className="website-stats-grid">{cards.map(card => <article className="website-stat-card" key={card.label}><span>{card.label}</span><strong>{card.value === null ? "Unavailable" : number(card.value)}</strong><small>{card.hint}</small></article>)}</div>
    <p className="website-stats-note">Statistics can be up to several minutes old. Downloads may update daily and are not installs or unique people. Deleted assets not previously recorded are excluded. Plays include listens of at least 30 seconds or completed listens in retained signed-in history; deleted history and offline or unrecorded plays are excluded. Visitor counts are approximate and start when tracking is enabled.</p>
    {stats?.downloads.lastObserved && <p className="website-stats-note">Latest recorded download observation: {stats.downloads.lastObserved.toISOString().slice(0, 10)} UTC.</p>}
  </>;
}
export async function WebsiteStatsPanel({ detailed = false }: { detailed?: boolean }) {
  const stats = await getWebsiteStats().catch(() => null);
  const latest = stats?.downloads.lastObserved ? null : await getLatestReleaseCached().catch(() => null);
  return <WebsiteStatsView stats={stats} latest={latest} detailed={detailed} />;
}
