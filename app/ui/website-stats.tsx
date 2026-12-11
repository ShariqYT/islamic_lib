import { AudioLines, Clock3, Disc3, Download, Globe2, Headphones, ListMusic, Mic2, Smartphone, UsersRound, MonitorDown } from "lucide-react";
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
  const cards = [
    { icon: Smartphone, label: "Android downloads", value: saved ? stats!.downloads.android : apk?.downloadCount ?? null, hint: downloadsHint },
    { icon: MonitorDown, label: "Windows downloads", value: saved ? stats!.downloads.windows : exe || msi ? (exe?.downloadCount ?? 0) + (msi?.downloadCount ?? 0) : null, hint: downloadsHint },
    ...(detailed ? [
      { icon: Download, label: "Windows EXE", value: saved ? stats!.downloads.windowsExe : exe?.downloadCount ?? null, hint: downloadsHint },
      { icon: Download, label: "Windows MSI", value: saved ? stats!.downloads.windowsMsi : msi?.downloadCount ?? null, hint: downloadsHint },
    ] : []),
    { icon: Headphones, label: "Qualifying plays", value: stats?.plays ?? null, hint: "Recorded signed-in listening" },
    { icon: Clock3, label: "Listening hours", value: stats?.hours ?? null, hint: "Time across qualifying plays" },
    { icon: UsersRound, label: "Registered users", value: stats?.users ?? null, hint: "Currently active accounts" },
    { icon: Globe2, label: "Visitors", value: stats?.visitors ?? null, hint: "Approximate browsers since tracking began" },
    { icon: AudioLines, label: "Recordings", value: stats?.recordings ?? null, hint: "Visible published recordings" },
    { icon: Mic2, label: "Artists", value: stats?.artists ?? null, hint: "Currently published" },
    { icon: Disc3, label: "Albums", value: stats?.albums ?? null, hint: "Published with a visible artist" },
    { icon: ListMusic, label: "Playlists", value: stats?.playlists ?? null, hint: "Public and active" },
  ];
  return <>
    {!stats && <p role="status" className="website-stats-note">Some statistics are unavailable because the database could not be reached. No values have been estimated.</p>}
    <div className="website-stats-grid">{cards.map(({ icon: Icon, ...card }) => <article className="website-stat-card" key={card.label}>
      <div className="website-stat-heading"><span className="website-stat-icon"><Icon size={16} aria-hidden="true" /></span><span>{card.label}</span></div>
      <strong className={card.value === null ? "website-stat-unavailable" : undefined}>{card.value === null ? "Unavailable" : number(card.value)}</strong>
      <small>{card.hint}</small>
    </article>)}</div>
    <p className="website-stats-note">Statistics can be up to several minutes old. Downloads may update daily and are not installs or unique people. Deleted assets not previously recorded are excluded. Plays include listens of at least 30 seconds or completed listens in retained signed-in history; deleted history and offline or unrecorded plays are excluded. Visitor counts are approximate and start when tracking is enabled.</p>
    {stats?.downloads.lastObserved && <p className="website-stats-note">Latest recorded download observation: {stats.downloads.lastObserved.toISOString().slice(0, 10)} UTC.</p>}
  </>;
}
export async function WebsiteStatsPanel({ detailed = false }: { detailed?: boolean }) {
  const stats = await getWebsiteStats().catch(() => null);
  const latest = stats?.downloads.lastObserved ? null : await getLatestReleaseCached().catch(() => null);
  return <WebsiteStatsView stats={stats} latest={latest} detailed={detailed} />;
}
