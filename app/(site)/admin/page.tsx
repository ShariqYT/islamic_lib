import { WebsiteStatsPanel } from "@/app/ui/website-stats";
import { StatsRefresh } from "@/app/ui/stats-refresh";
import { ReleaseCacheRefresh } from "@/app/ui/release-cache-refresh";
import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import {
  ArrowRight, BadgeCheck, CheckCircle2, Clock3, Disc3, ExternalLink, FileAudio, Flag, Headphones, History, Languages,
  LayoutDashboard, ListMusic, MailWarning, Mic2, Music2, ShieldCheck, ChartNoAxesCombined as ContextIcon, TrendingUp, UserPlus, UsersRound,
} from "lucide-react";
import { auth } from "@/auth";
import { adminDashboardScope, getAdminDashboard, type AttentionItem, type Kpi } from "@/lib/admin/analytics";
import { requestTimestamp } from "@/lib/request-time";
import { ActivityChart, DonutChart, GrowthChart } from "@/app/(site)/admin/dashboard-charts";
import { AdminPageHeader, DeltaBadge, ShareBar, Sparkline, formatAge, formatCount, formatHours, formatShortDay } from "@/app/(site)/admin/admin-ui";

export const metadata = { title: "Administration", robots: { index: false, follow: false } };

export const instant = false;

const kpiIcons: Record<string, ReactNode> = {
  plays: <Headphones size={16} aria-hidden="true" />,
  listeners: <UsersRound size={16} aria-hidden="true" />,
  hours: <Clock3 size={16} aria-hidden="true" />,
  accounts: <UserPlus size={16} aria-hidden="true" />,
  received: <FileAudio size={16} aria-hidden="true" />,
  decisions: <CheckCircle2 size={16} aria-hidden="true" />,
  pending: <Clock3 size={16} aria-hidden="true" />,
  reports: <Flag size={16} aria-hidden="true" />,
};

const trackStatusColors = { PUBLISHED: "var(--chart-1)", DRAFT: "var(--chart-6)", HIDDEN: "var(--chart-3)", TAKEN_DOWN: "var(--chart-4)" };
const decisionColors = { APPROVED: "var(--chart-2)", CHANGES_REQUESTED: "var(--chart-3)", REJECTED: "var(--chart-4)" };

const attentionIcons: Record<AttentionItem["kind"], ReactNode> = {
  submission: <FileAudio size={17} aria-hidden="true" />,
  report: <Flag size={17} aria-hidden="true" />,
  creator: <BadgeCheck size={17} aria-hidden="true" />,
  delivery: <MailWarning size={17} aria-hidden="true" />,
};

function auditTone(action: string) {
  if (action.startsWith("USER")) return "accounts";
  if (action.startsWith("COPYRIGHT") || action === "TRACK_TAKEN_DOWN") return "rights";
  if (action.startsWith("SUBMISSION")) return "submissions";
  if (action.startsWith("PLAYLIST") || action.startsWith("CREATOR")) return "community";
  return "catalog";
}

/** Daily counts of discrete events read better as bars than as a zig-zag line. */
const discreteKpis = new Set(["accounts", "received", "decisions"]);

function KpiCard({ kpi }: { kpi: Kpi }) {
  const value = kpi.format === "hours" ? formatHours(kpi.value) : formatCount(kpi.value);
  const body = (
    <>
      <span className="admin-kpi-label">{kpiIcons[kpi.id]}{kpi.label}</span>
      <strong className="admin-kpi-value">{value}</strong>
      {kpi.previous !== null ? <DeltaBadge value={kpi.value} previous={kpi.previous} /> : <span className="admin-kpi-hint">{kpi.hint}</span>}
      {kpi.series.length > 1 ? <Sparkline values={kpi.series} label={kpi.label} variant={discreteKpis.has(kpi.id) ? "bars" : "line"} /> : null}
    </>
  );
  return kpi.href
    ? <Link className="admin-kpi admin-kpi-link" href={kpi.href} title={kpi.hint}>{body}</Link>
    : <article className="admin-kpi" title={kpi.hint}>{body}</article>;
}

function Panel({ title, description, icon, action, className = "", children }: { title: string; description?: string; icon: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`ui-card admin-panel ${className}`} aria-label={title}>
      <header className="admin-panel-header">
        <span className="admin-panel-icon" aria-hidden="true">{icon}</span>
        <div><h2>{title}</h2>{description ? <p>{description}</p> : null}</div>
        {action ? <div className="admin-panel-action">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

async function AdminDashboardContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin");
  const role = session.user.role;
  const scope = adminDashboardScope(role);
  if (!scope.catalog && !scope.accounts && !scope.submissions && !scope.rights) redirect("/library");
  const now = requestTimestamp();
  const dashboard = await getAdminDashboard(scope, now);
  const { queue } = dashboard;
  const firstName = (session.user.name || session.user.email || "there").split(/[\s@]+/u)[0];

  const kpis: Kpi[] = [...dashboard.kpis];
  if (!scope.listening && queue.submissions) kpis.unshift({ id: "pending", label: "Awaiting review", value: queue.submissions.pending, previous: null, format: "number", hint: queue.submissions.oldestPending ? `Oldest waiting ${formatAge(queue.submissions.oldestPending, now)}` : "The queue is clear", series: [], href: "/admin/submissions" });
  if (!scope.listening && queue.rights) kpis.push({ id: "reports", label: "Open rights reports", value: queue.rights.open, previous: null, format: "number", hint: `${queue.rights.inReview} in review`, series: [], href: "/admin/copyright" });

  const waiting = (queue.submissions?.pending ?? 0) + (queue.rights?.open ?? 0) + (queue.creators?.pending ?? 0);
  const growthSeries = [
    ...(scope.accounts ? ["accounts" as const] : []),
    ...(scope.submissions ? ["submissions" as const, "decisions" as const] : []),
  ];
  const topMax = Math.max(1, ...(dashboard.topTracks ?? []).map((track) => track.plays));
  const languageMax = Math.max(1, ...(dashboard.catalog?.languages ?? []).map((language) => language.value));
  const publishedTracks = dashboard.catalog?.statuses.find((slice) => slice.key === "PUBLISHED")?.value ?? 0;

  return (
    <main className="admin-page admin-dashboard">
      <AdminPageHeader
        eyebrow="Library operations"
        icon={<LayoutDashboard size={14} aria-hidden="true" />}
        title={<>Welcome back, {firstName}</>}
        description={<>Here’s how IslamicLib is doing · <span className="admin-range">{formatShortDay(dashboard.range.start)} – {formatShortDay(dashboard.range.end)}</span></>}
        actions={<>
          <Link className="ui-btn ui-btn-secondary" href="/explore"><ExternalLink size={15} aria-hidden="true" /> View site</Link>
          {queue.submissions ? <Link className="ui-btn" href="/admin/submissions"><ShieldCheck size={15} aria-hidden="true" /> Review queue{queue.submissions.pending ? <span className="admin-btn-count">{queue.submissions.pending}</span> : null}</Link> : null}
        </>}
      />

      {scope.catalog && scope.accounts && <section className="ui-card admin-panel" aria-label="Website statistics"><header className="admin-panel-header"><div><h2>Website statistics</h2><p>Recorded totals and the current public catalog</p></div><div><StatsRefresh /><ReleaseCacheRefresh /></div></header><Suspense fallback={<p>Loading statistics…</p>}><WebsiteStatsPanel detailed /></Suspense></section>}

      {kpis.length ? (
        <section className="admin-kpis" aria-label="Key metrics for the last 30 days">
          <div className="admin-kpis-grid" data-count={kpis.length}>{kpis.map((kpi) => <KpiCard key={kpi.id} kpi={kpi} />)}</div>
        </section>
      ) : null}

      <div className="admin-dashboard-grid">
        {dashboard.activity ? (
          <Panel className="span-8" title="Listening activity" description="Daily qualifying plays across the published catalog" icon={<TrendingUp size={17} />}>
            <ActivityChart data={dashboard.activity} />
          </Panel>
        ) : null}

        {dashboard.catalog ? (
          <Panel className="span-4" title="Catalog health" description="Recordings by visibility status" icon={<Disc3 size={17} />} action={<Link className="ui-link" href="/admin/catalog">Manage <ArrowRight size={13} aria-hidden="true" /></Link>}>
            <DonutChart data={dashboard.catalog.statuses} centerLabel="recordings" colors={trackStatusColors} />
            <dl className="admin-mini-stats">
              <div><dt>Published artists</dt><dd>{formatCount(dashboard.catalog.publishedArtists)}</dd></div>
              <div><dt>Published albums</dt><dd>{formatCount(dashboard.catalog.publishedAlbums)}</dd></div>
              <div><dt>Public playlists</dt><dd>{formatCount(dashboard.catalog.publicPlaylists)}</dd></div>
              <div><dt>New this period</dt><dd>{formatCount(dashboard.catalog.newTracks)}</dd></div>
            </dl>
          </Panel>
        ) : null}

        {dashboard.growth && growthSeries.length ? (
          <Panel className={dashboard.decisionMix && !dashboard.catalog ? "span-8" : "span-6"} title={scope.accounts ? "Community growth" : "Review pipeline"} description="Weekly totals over the last 12 weeks" icon={<ContextIcon size={17} />}>
            <GrowthChart data={dashboard.growth} series={growthSeries} />
          </Panel>
        ) : null}

        {dashboard.decisionMix && !dashboard.catalog ? (
          <Panel className="span-4" title="Decision mix" description="Review outcomes in the last 30 days" icon={<CheckCircle2 size={17} />}>
            <DonutChart data={dashboard.decisionMix} centerLabel="decisions" emptyLabel="No decisions yet" colors={decisionColors} />
          </Panel>
        ) : null}

        {dashboard.topTracks ? (
          <Panel className="span-6" title="Top recordings" description="Most played in the last 30 days" icon={<Music2 size={17} />} action={<Link className="ui-link" href="/trending">Trending <ArrowRight size={13} aria-hidden="true" /></Link>}>
            {dashboard.topTracks.length ? (
              <ol className="admin-top-tracks">
                {dashboard.topTracks.map((track, index) => (
                  <li key={track.id}>
                    <span className="admin-top-rank">{String(index + 1).padStart(2, "0")}</span>
                    <span className="admin-top-copy">
                      {track.status === "PUBLISHED" && track.slug ? <Link href={`/tracks/${track.slug}`}>{track.title}</Link> : <strong>{track.title}</strong>}
                      <small>{track.artist}</small>
                      <span className="admin-top-stats">
                        <span><UsersRound size={12} aria-hidden="true" /> {formatCount(track.listeners)} {track.listeners === 1 ? "listener" : "listeners"}</span>
                        <span><CheckCircle2 size={12} aria-hidden="true" /> {track.completionRate}% completed</span>
                      </span>
                    </span>
                    <span className="admin-top-plays"><b>{formatCount(track.plays)}<span className="visually-hidden"> plays</span></b><ShareBar value={track.plays} max={topMax} /></span>
                  </li>
                ))}
              </ol>
            ) : <p className="admin-panel-empty">No qualifying plays in this period yet.</p>}
          </Panel>
        ) : null}

        <Panel
          className={dashboard.audit ? "span-6" : dashboard.topTracks ? "span-6" : "span-12"}
          title="Needs attention"
          description={waiting ? `${waiting} ${waiting === 1 ? "item is" : "items are"} waiting for a decision` : "Every queue you can act on is clear"}
          icon={<Clock3 size={17} />}
          action={scope.submissions || scope.rights ? <Link className="ui-link" href="/admin/moderation">All queues <ArrowRight size={13} aria-hidden="true" /></Link> : null}
        >
          <div className="admin-queue-summary">
            {queue.submissions ? <Link href="/admin/submissions"><FileAudio size={15} aria-hidden="true" /><b>{queue.submissions.pending}</b> waiting · {queue.submissions.inReview} in review</Link> : null}
            {queue.rights ? <Link href="/admin/copyright"><Flag size={15} aria-hidden="true" /><b>{queue.rights.open}</b> new reports · {queue.rights.inReview} in review</Link> : null}
            {queue.creators ? <Link href="/admin/creators"><Mic2 size={15} aria-hidden="true" /><b>{queue.creators.pending}</b> creator {queue.creators.pending === 1 ? "profile" : "profiles"}</Link> : null}
          </div>
          {queue.items.length ? (
            <ul className="admin-attention-list">
              {queue.items.map((item) => (
                <li key={item.id}>
                  <Link href={item.href}>
                    <span className="admin-attention-icon" data-kind={item.kind}>{attentionIcons[item.kind]}</span>
                    <span className="admin-attention-copy"><strong>{item.title}</strong><small>{item.detail}</small></span>
                    {item.createdAt ? <span className="ui-badge" data-tone={now - new Date(item.createdAt).getTime() > 3 * 86_400_000 ? "warning" : undefined}>{formatAge(item.createdAt, now)}</span> : <span className="ui-badge" data-tone="danger">Action needed</span>}
                    <ArrowRight className="admin-attention-arrow" size={15} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="admin-all-clear"><CheckCircle2 size={22} aria-hidden="true" /><div><strong>All caught up</strong><span>New submissions, reports, and creator profiles will appear here.</span></div></div>
          )}
        </Panel>

        {dashboard.audit ? (
          <Panel className="span-6" title="Recent activity" description="Latest recorded administrative decisions" icon={<History size={17} />} action={<Link className="ui-link" href="/admin/audit-logs">Audit trail <ArrowRight size={13} aria-hidden="true" /></Link>}>
            {dashboard.audit.length ? (
              <ol className="admin-timeline">
                {dashboard.audit.map((entry) => (
                  <li key={entry.id} data-tone={auditTone(entry.action)}>
                    <span className="admin-timeline-dot" aria-hidden="true" />
                    <div>
                      <p>{entry.summary}</p>
                      <small>{entry.actor ?? "System"} · {entry.action.replaceAll("_", " ").toLowerCase()} · <time dateTime={entry.createdAt}>{formatAge(entry.createdAt, now)}</time></small>
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p className="admin-panel-empty">No administrative actions have been recorded yet.</p>}
          </Panel>
        ) : null}

        {dashboard.roles ? (
          <Panel className="span-4" title="Community" description="Active accounts by role" icon={<UsersRound size={17} />} action={<Link className="ui-link" href="/admin/users">Accounts <ArrowRight size={13} aria-hidden="true" /></Link>}>
            <DonutChart data={dashboard.roles} centerLabel="accounts" />
          </Panel>
        ) : null}

        {dashboard.catalog ? (
          <Panel className="span-4" title="Languages" description={`${formatCount(publishedTracks)} published recordings`} icon={<Languages size={17} />}>
            {dashboard.catalog.languages.length ? (
              <ul className="admin-bars">
                {dashboard.catalog.languages.slice(0, 7).map((language, index) => (
                  <li key={language.key}><span>{language.label}</span><ShareBar value={language.value} max={languageMax} tone={index % 3 === 1 ? "mint" : index % 3 === 2 ? "amber" : "primary"} /><b>{language.value}</b></li>
                ))}
              </ul>
            ) : <p className="admin-panel-empty">No published recordings yet.</p>}
          </Panel>
        ) : null}

        {dashboard.decisionMix && dashboard.catalog ? (
          <Panel className="span-4" title="Decision mix" description="Review outcomes in the last 30 days" icon={<ListMusic size={17} />}>
            <DonutChart data={dashboard.decisionMix} centerLabel="decisions" emptyLabel="No decisions yet" colors={decisionColors} />
          </Panel>
        ) : null}
      </div>
    </main>
  );
}

export default function AdminDashboardPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing administration workspace" />}><AdminDashboardContent /></Suspense>;
}
