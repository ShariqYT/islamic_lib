import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ArrowUpRight, CloudUpload, Music2 } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getOwnCreatorInsights, getOwnCreatorOverview } from "@/lib/creator/service";
import { requestTimestamp } from "@/lib/request-time";
import { formatCount } from "@/app/(site)/admin/admin-ui";
import { formatDuration } from "@/app/catalog/catalog-track-list";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";
import { StatusBadge, releaseStatusMeta } from "@/app/(site)/creator/studio-ui";

export const metadata = { title: "My releases", alternates: { canonical: "/creator/releases" }, robots: { index: false, follow: false } };

export const instant = false;

const releaseDateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

type Props = { searchParams: Promise<{ page?: string | string[] }> };
const perPage = 25;

async function CreatorReleasesContent({ searchParams }: Props) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator%2Freleases");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  const [overview, insights] = await Promise.all([
    getOwnCreatorOverview(session.user.id),
    getOwnCreatorInsights(session.user.id, requestTimestamp()),
  ]);
  const pages = Math.max(1, Math.ceil(overview.releases.length / perPage));
  const page = Math.min(parsePageParam((await searchParams).page), pages);
  const pageReleases = overview.releases.slice((page - 1) * perPage, page * perPage);
  const counts = overview.releases.reduce<Record<string, number>>((all, release) => ({ ...all, [release.status]: (all[release.status] ?? 0) + 1 }), {});

  return (
    <main className="subpage page-width creator-page studio-page">
      <div className="section-kicker"><span>CREATOR STUDIO</span><span className="kicker-line" /> RELEASES</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Attributed to your account</p>
        <h1>Releases and<br /><em>review status.</em></h1>
        <p className="subpage-lede">Every catalog recording attributed to your account. Hidden and taken-down items stay listed here for transparency.</p>
        <div className="library-actions"><Link className="ui-btn ui-btn-lg" href="/upload"><CloudUpload size={16} aria-hidden="true" /> New submission</Link></div>
      </div>

      <section className="ui-card admin-table-card studio-releases" aria-labelledby="releases-heading">
        <div className="admin-table-toolbar">
          <p id="releases-heading"><strong>{formatCount(overview.releases.length)}</strong> {overview.releases.length === 1 ? "recording" : "recordings"}</p>
          <div className="studio-release-counts">
            {Object.entries(counts).map(([status, count]) => <StatusBadge key={status} meta={{ label: `${count} ${(releaseStatusMeta[status]?.label ?? status).toLowerCase()}`, tone: releaseStatusMeta[status]?.tone }} />)}
          </div>
        </div>
        {overview.releases.length ? (
          <div className="admin-table-scroll">
            <table className="admin-table studio-table">
              <thead><tr><th scope="col">Recording</th><th scope="col">Status</th><th scope="col">Released</th><th scope="col" className="studio-num">Plays · {insights.days} days</th><th scope="col" className="studio-num">All time</th><th scope="col"><span className="visually-hidden">Open</span></th></tr></thead>
              <tbody>
                {pageReleases.map((release) => (
                  <tr key={release.id}>
                    <td data-label="Recording">
                      <span className="studio-table-title">{release.title}</span>
                      <small className="studio-table-sub">{release.language} · {formatDuration(release.durationSeconds)}</small>
                    </td>
                    <td data-label="Status"><StatusBadge meta={releaseStatusMeta[release.status] ?? { label: release.status, tone: undefined }} /></td>
                    <td data-label="Released">{release.releaseDate ? <time dateTime={new Date(release.releaseDate).toISOString()}>{releaseDateFormatter.format(new Date(release.releaseDate))}</time> : <span className="studio-muted">—</span>}</td>
                    <td data-label={`Plays · ${insights.days} days`} className="studio-num">{formatCount(insights.byTrack[release.id]?.current ?? 0)}</td>
                    <td data-label="All time" className="studio-num">{formatCount(insights.byTrack[release.id]?.allTime ?? 0)}</td>
                    <td className="admin-table-actions">{release.status === "PUBLISHED" ? <Link className="ui-btn ui-btn-ghost ui-btn-sm" href={`/tracks/${release.slug}`}>Open <ArrowUpRight size={14} aria-hidden="true" /></Link> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ui-empty admin-table-empty">
            <span className="ui-empty-icon"><Music2 size={24} aria-hidden="true" /></span>
            <h3>Your approved recordings will appear here.</h3>
            <p>Submit a recording for review. Once it is approved it joins the catalog and is listed on this page.</p>
            <Link className="ui-btn" href="/upload"><CloudUpload size={15} aria-hidden="true" /> Submit a recording</Link>
          </div>
        )}
        <div className="studio-releases-pager"><Pagination href="/creator/releases" page={page} pages={pages} label="Your releases" total={overview.releases.length} noun={["recording", "recordings"]} /></div>
      </section>
    </main>
  );
}

export default function CreatorReleasesPage(props: Props) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing your releases" />}><CreatorReleasesContent {...props} /></Suspense>;
}
