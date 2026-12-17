import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ArrowRight, BadgeCheck, CloudUpload, ExternalLink, Headphones, Hourglass, ListChecks, Music2, PlayCircle, UserRound } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { listPublishedTracksByRightsHolder } from "@/lib/catalog/service";
import { getOwnCreatorInsights, getOwnCreatorOverview } from "@/lib/creator/service";
import { requestTimestamp } from "@/lib/request-time";
import { DeltaBadge, ShareBar, Sparkline, formatCount, formatHours } from "@/app/(site)/admin/admin-ui";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { SectionHeader } from "@/app/ui/collection-card";
import { StatusBadge, StudioKpis, StudioPanel, profileStatusMeta, submissionStatusMeta, submissionStatusOrder } from "@/app/(site)/creator/studio-ui";

export const metadata = { title: "Creator studio", alternates: { canonical: "/creator" }, robots: { index: false, follow: false } };

export const instant = false;

async function CreatorDashboardContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  const now = requestTimestamp();
  const [overview, insights, published] = await Promise.all([
    getOwnCreatorOverview(session.user.id),
    getOwnCreatorInsights(session.user.id, now),
    listPublishedTracksByRightsHolder(session.user.id, 5),
  ]);
  const submissionCounts = submissionStatusOrder.map((status) => ({ status, count: overview.submissions[status] ?? 0 })).filter((row) => row.count > 0);
  const submitted = submissionCounts.reduce((sum, row) => sum + row.count, 0);
  const awaiting = (overview.submissions.PENDING ?? 0) + (overview.submissions.IN_REVIEW ?? 0);
  const needsChanges = overview.submissions.CHANGES_REQUESTED ?? 0;
  const profile = overview.profile;
  const profileMeta = profileStatusMeta[profile?.status ?? "NONE"] ?? profileStatusMeta.NONE;
  const maxSubmissions = Math.max(1, ...submissionCounts.map((row) => row.count));
  const firstName = (session.user.name || "there").trim().split(/\s+/u)[0];

  return (
    <main className="subpage page-width creator-page studio-page">
      <div className="section-kicker"><span>CREATOR STUDIO</span><span className="kicker-line" /> YOUR WORK</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Welcome back, {firstName}</p>
        <h1>Keep your work<br /><em>in view.</em></h1>
        <p className="subpage-lede">Follow your submissions through review, see how published recordings are being heard, and keep your creator profile current.</p>
        <div className="library-actions">
          <Link className="ui-btn ui-btn-lg" href="/upload"><CloudUpload size={16} aria-hidden="true" /> New submission</Link>
          <Link className="ui-btn ui-btn-secondary ui-btn-lg" href="/creator/bulk-upload"><CloudUpload size={16} aria-hidden="true" /> Bulk submit</Link>
          {profile?.status === "VERIFIED" ? <Link className="ui-btn ui-btn-secondary ui-btn-lg" href={`/creators/${profile.id}`}><ExternalLink size={16} aria-hidden="true" /> View public profile</Link> : null}
        </div>
      </div>

      <StudioKpis label="Your studio at a glance" kpis={[
        {
          id: "plays",
          label: `Plays · ${insights.days} days`,
          icon: <Headphones size={15} aria-hidden="true" />,
          value: formatCount(insights.plays.current),
          footer: <DeltaBadge value={insights.plays.current} previous={insights.plays.previous} />,
          chart: <Sparkline values={insights.activity.map((point) => point.plays)} label="Daily plays" />,
          href: "/creator/analytics",
          hint: "Signed-in listens of 30 seconds or more",
        },
        {
          id: "time",
          label: "Listening time",
          icon: <PlayCircle size={15} aria-hidden="true" />,
          value: formatHours(insights.hours.current),
          footer: <DeltaBadge value={insights.hours.current} previous={insights.hours.previous} />,
          chart: <Sparkline values={insights.activity.map((point) => point.minutes)} label="Daily minutes listened" />,
          href: "/creator/analytics",
          hint: "Total time across qualifying plays",
        },
        {
          id: "published",
          label: "Published recordings",
          icon: <Music2 size={15} aria-hidden="true" />,
          value: formatCount(overview.analytics.publishedReleases),
          footer: <span className="admin-kpi-hint">{formatCount(insights.allTimePlays)} plays all time</span>,
          href: "/creator/releases",
        },
        {
          id: "review",
          label: "Awaiting review",
          icon: <Hourglass size={15} aria-hidden="true" />,
          value: formatCount(awaiting),
          footer: <span className="admin-kpi-hint">{needsChanges ? `${needsChanges} need${needsChanges === 1 ? "s" : ""} your changes` : `${formatCount(submitted)} submissions in total`}</span>,
          href: "/my-submissions",
        },
      ]} />

      <div className="admin-dashboard-grid studio-grid">
        <StudioPanel className="span-8" title="Most played recordings" description={`Qualifying plays in the last ${insights.days} days`} icon={<Headphones size={17} />} action={<Link className="ui-link" href="/creator/analytics">Insights <ArrowRight size={13} aria-hidden="true" /></Link>}>
          {(() => {
            const ranked = overview.releases
              .map((release) => ({ ...release, plays: insights.byTrack[release.id]?.current ?? 0, allTime: insights.byTrack[release.id]?.allTime ?? 0 }))
              .filter((release) => release.allTime > 0)
              .sort((a, b) => b.plays - a.plays || b.allTime - a.allTime)
              .slice(0, 5);
            const max = Math.max(1, ...ranked.map((release) => release.plays));
            return ranked.length ? (
              <ol className="admin-top-tracks">
                {ranked.map((release, index) => (
                  <li key={release.id}>
                    <span className="admin-top-rank">{String(index + 1).padStart(2, "0")}</span>
                    <span className="admin-top-copy">
                      {release.status === "PUBLISHED" ? <Link href={`/tracks/${release.slug}`}>{release.title}</Link> : <strong>{release.title}</strong>}
                      <small>{release.language} · {formatCount(release.allTime)} plays all time</small>
                    </span>
                    <span className="admin-top-plays"><b>{formatCount(release.plays)}<span className="visually-hidden"> plays in the last {insights.days} days</span></b><ShareBar value={release.plays} max={max} /></span>
                  </li>
                ))}
              </ol>
            ) : <p className="admin-panel-empty">Plays of your published recordings will appear here.</p>;
          })()}
        </StudioPanel>

        <div className="span-4 studio-side">
          <StudioPanel title="Creator profile" description={profileMeta.hint} icon={<UserRound size={17} />}>
            <div className="studio-profile">
              <span className="ui-avatar ui-avatar-lg" data-tone={avatarToneFor(profile?.displayName ?? session.user.name)} aria-hidden="true">{initialsFor(profile?.displayName ?? session.user.name, session.user.email)}</span>
              <div>
                <strong>{profile?.displayName ?? session.user.name ?? "Your profile"}</strong>
                <StatusBadge meta={profileMeta} />
              </div>
            </div>
            <Link className="ui-btn ui-btn-secondary ui-btn-block" href="/creator/profile">{profile ? <><BadgeCheck size={15} aria-hidden="true" /> Edit profile</> : <><UserRound size={15} aria-hidden="true" /> Create your profile</>}</Link>
          </StudioPanel>
          <StudioPanel title="Submissions" description={submitted ? `${formatCount(submitted)} from your account` : "Nothing submitted yet"} icon={<ListChecks size={17} />} action={<Link className="ui-link" href="/my-submissions">View all <ArrowRight size={13} aria-hidden="true" /></Link>}>
            {submissionCounts.length ? (
              <ul className="studio-pipeline">
                {submissionCounts.map(({ status, count }) => {
                  const meta = submissionStatusMeta[status] ?? { label: status, tone: undefined };
                  return (
                    <li key={status}>
                      <StatusBadge meta={meta} />
                      <ShareBar value={count} max={maxSubmissions} tone={meta.tone === "success" ? "mint" : meta.tone === "warning" ? "amber" : "primary"} />
                      <b>{formatCount(count)}</b>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="admin-panel-empty">Your first upload will show its review progress here.</p>}
          </StudioPanel>
        </div>
      </div>

      <section className="track-section" aria-labelledby="recent-releases-heading">
        <SectionHeader id="recent-releases-heading" title="Recent releases" description="Your newest recordings in the public catalog." aside={<Link className="ui-btn ui-btn-ghost ui-btn-sm" href="/creator/releases">All releases <ArrowRight size={14} aria-hidden="true" /></Link>} />
        {published.length ? (
          <TrackList label="Recent releases">
            {published.map((track, index) => {
              const plays = insights.byTrack[track.id]?.current ?? 0;
              return <li key={track.id}><TrackCard track={track} position={index + 1} meta={<span className="studio-track-plays"><b>{formatCount(plays)}</b> plays · {insights.days} days</span>} /></li>;
            })}
          </TrackList>
        ) : (
          <div className="ui-empty library-empty-card">
            <span className="ui-empty-icon"><Music2 size={24} aria-hidden="true" /></span>
            <h3>No published recordings yet.</h3>
            <p>Approved submissions from your account will appear here once they join the catalog.</p>
            <Link className="ui-btn" href="/upload"><CloudUpload size={15} aria-hidden="true" /> Submit a recording</Link>
          </div>
        )}
      </section>
    </main>
  );
}

export default function CreatorDashboardPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing creator studio" />}><CreatorDashboardContent /></Suspense>;
}
