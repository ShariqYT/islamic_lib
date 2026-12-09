import { getWebsiteStats } from "@/lib/stats/site";

type Stats = Awaited<ReturnType<typeof getWebsiteStats>>;
function number(value: number) { return new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(value); }

export function WebsiteStatsView({ stats, detailed = false }: { stats: Stats; detailed?: boolean }) {
  const cards: Array<{ label: string; value: number | null; hint: string }> = [
    { label: "Android downloads", value: stats.downloads.lastObserved ? stats.downloads.android : null, hint: "Recorded GitHub APK downloads" },
    { label: "Windows downloads", value: stats.downloads.lastObserved ? stats.downloads.windows : null, hint: "Recorded EXE and MSI downloads" },
    ...(detailed ? [
      { label: "Windows EXE", value: stats.downloads.lastObserved ? stats.downloads.windowsExe : null, hint: "Recorded setup EXE downloads" },
      { label: "Windows MSI", value: stats.downloads.lastObserved ? stats.downloads.windowsMsi : null, hint: "Recorded MSI downloads" },
    ] : []),
    { label: "Qualifying plays", value: stats.plays, hint: "Recorded signed-in listening" },
    { label: "Listening hours", value: stats.hours, hint: "Time across qualifying plays" },
    { label: "Registered users", value: stats.users, hint: "Currently active accounts" },
    { label: "Visitors", value: stats.visitors, hint: "Approximate browsers since tracking began" },
    { label: "Recordings", value: stats.recordings, hint: "Currently published" },
    { label: "Artists", value: stats.artists, hint: "Currently published" },
    { label: "Albums", value: stats.albums, hint: "Currently published" },
    { label: "Playlists", value: stats.playlists, hint: "Public and active" },
  ];
  return <>
    <div className="website-stats-grid">{cards.map(card => <article className="website-stat-card" key={card.label}><span>{card.label}</span><strong>{card.value === null ? "Not available yet" : number(card.value)}</strong><small>{card.hint}</small></article>)}</div>
    <p className="website-stats-note">Downloads include saved GitHub asset counts and may update daily; downloads are not installs or unique people. Deleted assets not previously recorded are excluded. Plays include listens of at least 30 seconds or completed listens in retained signed-in history; deleted history and offline or unrecorded plays are excluded. Visitor counts are approximate and start when tracking is enabled.</p>
    {stats.downloads.lastObserved && <p className="website-stats-note">Latest recorded download observation: {stats.downloads.lastObserved.toISOString().slice(0, 10)} UTC.</p>}
  </>;
}
export async function WebsiteStatsPanel({ detailed = false }: { detailed?: boolean }) {
  const stats = await getWebsiteStats().catch(() => null);
  return stats ? <WebsiteStatsView stats={stats} detailed={detailed} /> : <p role="status">Statistics are temporarily unavailable. Please try again later.</p>;
}
