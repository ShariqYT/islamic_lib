import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Activity, Headphones, Library, PlayCircle, ShieldCheck, UsersRound } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getOwnCreatorInsights, getOwnCreatorOverview } from "@/lib/creator/service";
import { requestTimestamp } from "@/lib/request-time";
import { DeltaBadge, ShareBar, Sparkline, formatCount, formatHours } from "@/app/[lang]/admin/admin-ui";
import { ActivityChart } from "@/app/[lang]/admin/dashboard-charts";
import { StatusBadge, StudioKpis, StudioPanel, releaseStatusMeta } from "@/app/[lang]/creator/studio-ui";

export const metadata = { title: "Creator analytics", alternates: { canonical: "/creator/analytics" }, robots: { index: false, follow: false } };

export const instant = false;

async function CreatorAnalyticsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator%2Fanalytics");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  const now = requestTimestamp();
  const [overview, insights] = await Promise.all([
    getOwnCreatorOverview(session.user.id),
    getOwnCreatorInsights(session.user.id, now),
  ]);
  const rows = overview.releases
    .map((release) => ({ ...release, plays: insights.byTrack[release.id]?.current ?? 0, allTime: insights.byTrack[release.id]?.allTime ?? 0 }))
    .sort((a, b) => b.plays - a.plays || b.allTime - a.allTime || a.title.localeCompare(b.title));
  const maxPlays = Math.max(1, ...rows.map((row) => row.plays));

  return (
    <main className="subpage page-width creator-page studio-page">
      <div className="section-kicker"><span>CREATOR STUDIO</span><span className="kicker-line" /> LISTENING</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Aggregate listening data</p>
        <h1>Hear how your<br /><em>work travels.</em></h1>
        <p className="subpage-lede">Counts include signed-in plays that reach at least 30 seconds or are completed, compared with the {insights.days} days before.</p>
      </div>

      <StudioKpis label={`Listening in the last ${insights.days} days`} kpis={[
        { id: "plays", label: "Qualifying plays", icon: <Headphones size={15} aria-hidden="true" />, value: formatCount(insights.plays.current), footer: <DeltaBadge value={insights.plays.current} previous={insights.plays.previous} />, chart: <Sparkline values={insights.activity.map((point) => point.plays)} label="Daily plays" />, hint: "Listens of 30 seconds or more" },
        { id: "listeners", label: "Listeners", icon: <UsersRound size={15} aria-hidden="true" />, value: formatCount(insights.listeners.current), footer: <DeltaBadge value={insights.listeners.current} previous={insights.listeners.previous} />, chart: <Sparkline values={insights.activity.map((point) => point.listeners)} label="Daily listeners" variant="bars" />, hint: "Signed-in accounts that listened, counted once" },
        { id: "time", label: "Listening time", icon: <PlayCircle size={15} aria-hidden="true" />, value: formatHours(insights.hours.current), footer: <DeltaBadge value={insights.hours.current} previous={insights.hours.previous} />, chart: <Sparkline values={insights.activity.map((point) => point.minutes)} label="Daily minutes" />, hint: "Total time across qualifying plays" },
        { id: "all-time", label: "Plays all time", icon: <Library size={15} aria-hidden="true" />, value: formatCount(insights.allTimePlays), footer: <span className="admin-kpi-hint">Across {formatCount(overview.analytics.publishedReleases)} published {overview.analytics.publishedReleases === 1 ? "recording" : "recordings"}</span> },
      ]} />

      <div className="admin-dashboard-grid studio-grid">
        <StudioPanel className="span-12" title="Daily activity" description={`Your recordings over the last ${insights.days} days`} icon={<Activity size={17} />}>
          <ActivityChart data={insights.activity} />
        </StudioPanel>

        <section className="ui-card admin-table-card span-12" aria-labelledby="per-recording-heading">
          <div className="admin-table-toolbar">
            <p id="per-recording-heading"><strong>Plays by recording</strong> · sorted by the last {insights.days} days</p>
            <Link className="ui-link" href="/creator/releases">Manage releases</Link>
          </div>
          {rows.length ? (
            <div className="admin-table-scroll">
              <table className="admin-table studio-table">
                <thead><tr><th scope="col">Recording</th><th scope="col">Status</th><th scope="col">Last {insights.days} days</th><th scope="col" className="studio-num">All time</th></tr></thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td data-label="Recording">
                        <span className="studio-table-title">{row.status === "PUBLISHED" ? <Link href={`/tracks/${row.slug}`}>{row.title}</Link> : row.title}</span>
                        <small className="studio-table-sub">{row.language}</small>
                      </td>
                      <td data-label="Status"><StatusBadge meta={releaseStatusMeta[row.status] ?? { label: row.status, tone: undefined }} /></td>
                      <td data-label={`Last ${insights.days} days`}><span className="studio-table-share"><b>{formatCount(row.plays)}</b><ShareBar value={row.plays} max={maxPlays} /></span></td>
                      <td data-label="All time" className="studio-num">{formatCount(row.allTime)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="ui-empty admin-table-empty"><span className="ui-empty-icon"><Headphones size={24} aria-hidden="true" /></span><h3>No recordings yet.</h3><p>Listening insights appear once a recording attributed to you is published.</p></div>}
        </section>
      </div>

      <p className="studio-privacy-note"><ShieldCheck size={15} aria-hidden="true" /> Listener accounts, precise locations, and per-person listening histories are never shown in creator analytics. <Link href="/privacy">Read the privacy page</Link>.</p>
    </main>
  );
}

export default function CreatorAnalyticsPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing listening analytics" />}><CreatorAnalyticsContent /></Suspense>;
}
