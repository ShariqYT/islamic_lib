import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CircleAlert, CircleCheck, CircleX, Clock3, FileAudio, FileCheck, Headphones, MessageSquareQuote, PencilLine, Plus, Search, UploadCloud } from "lucide-react";
import { auth } from "@/auth";
import { listMySubmissions } from "@/lib/submissions/service";
import type { SubmissionStatus } from "@/models/submission";
import { CancelSubmissionButton } from "@/app/(site)/my-submissions/cancel-submission-button";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";

export const metadata = { title: "My submissions", robots: { index: false, follow: false } };

type FilterKey = "all" | "active" | "changes" | "approved" | "closed";
const filters: Array<{ key: FilterKey; label: string; statuses?: SubmissionStatus[] }> = [
  { key: "all", label: "All" },
  { key: "active", label: "In progress", statuses: ["DRAFT", "UPLOADING", "PENDING", "IN_REVIEW"] },
  { key: "changes", label: "Needs changes", statuses: ["CHANGES_REQUESTED"] },
  { key: "approved", label: "Approved", statuses: ["APPROVED"] },
  { key: "closed", label: "Not approved", statuses: ["REJECTED", "TAKEN_DOWN"] },
];

const statusMeta: Record<SubmissionStatus, { label: string; tone: "primary" | "success" | "danger" | "warning" | "info" | undefined; description: string }> = {
  DRAFT: { label: "Draft", tone: undefined, description: "The submission was started but the upload has not begun." },
  UPLOADING: { label: "Upload incomplete", tone: "warning", description: "The private upload did not finish. Withdraw it and submit again when you are ready." },
  PENDING: { label: "Waiting for review", tone: "info", description: "Your audio passed file checks and is in the review queue." },
  IN_REVIEW: { label: "In review", tone: "primary", description: "A reviewer is listening and checking the details now." },
  APPROVED: { label: "Published", tone: "success", description: "Approved and added to the public catalog." },
  REJECTED: { label: "Not approved", tone: "danger", description: "This recording was not approved for the catalog." },
  CHANGES_REQUESTED: { label: "Changes requested", tone: "warning", description: "The reviewer asked for updates before publishing." },
  TAKEN_DOWN: { label: "Taken down", tone: "danger", description: "This recording was removed from the public catalog." },
};

function timelineFor(status: SubmissionStatus) {
  const decision = status === "APPROVED" ? { label: "Published", state: "done" }
    : status === "REJECTED" ? { label: "Not approved", state: "failed" }
      : status === "CHANGES_REQUESTED" ? { label: "Changes requested", state: "attention" }
        : status === "TAKEN_DOWN" ? { label: "Taken down", state: "failed" }
          : { label: "Decision", state: "upcoming" };
  const submitted = status === "DRAFT" || status === "UPLOADING" ? "current" : "done";
  const review = status === "PENDING" ? "upcoming" : status === "IN_REVIEW" ? "current" : status === "DRAFT" || status === "UPLOADING" ? "upcoming" : "done";
  return [
    { label: status === "UPLOADING" ? "Uploading" : status === "DRAFT" ? "Started" : "Submitted", state: submitted },
    { label: status === "PENDING" ? "Queued for review" : "In review", state: status === "PENDING" ? "current" : review },
    decision,
  ];
}

const formatDate = (value?: Date | string | null) => value
  ? new Date(value).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
  : "";

type Props = { searchParams: Promise<{ status?: string | string[]; page?: string | string[] }> };
const perPage = 20;

async function MySubmissionsContent({ searchParams }: Props) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fmy-submissions");
  const params = await searchParams;
  const requested = params.status;
  const activeFilter = filters.find((filter) => filter.key === (Array.isArray(requested) ? requested[0] : requested)) ?? filters[0];
  const page = parsePageParam(params.page);
  const result = await listMySubmissions(session.user.id, page, perPage, activeFilter.statuses);
  const counts = result.counts;
  const countFor = (statuses?: SubmissionStatus[]) => statuses ? statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0) : Object.values(counts).reduce((sum, value) => sum + (value ?? 0), 0);
  const stats = [
    { label: "Total submissions", value: countFor(), icon: FileAudio, tone: "primary" },
    { label: "In progress", value: countFor(filters[1].statuses), icon: Clock3, tone: "info" },
    { label: "Needs changes", value: countFor(filters[2].statuses), icon: PencilLine, tone: "warning" },
    { label: "Approved", value: countFor(filters[3].statuses), icon: CircleCheck, tone: "success" },
  ];

  return (
    <main className="subpage page-width my-submissions-page">
      <header className="ui-page-header">
        <div className="ui-page-header-copy">
          <p className="ui-page-eyebrow"><FileCheck size={14} aria-hidden="true" /> Your submissions · private to you</p>
          <h1 className="ui-page-title">Your work, handled with care.</h1>
          <p className="ui-page-description">Follow every recording from upload to review decision. Submission history remains even if a recording is later removed from the catalog.</p>
        </div>
        <div className="ui-page-actions">
          <Link className="ui-btn" href="/upload"><Plus size={16} aria-hidden="true" /> Submit a nasheed</Link>
        </div>
      </header>

      <section className="submission-stats" aria-label="Submission summary">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div className="submission-stat" data-tone={tone} key={label}>
            <span className="submission-stat-icon" aria-hidden="true"><Icon size={18} /></span>
            <div><strong>{value}</strong><span>{label}</span></div>
          </div>
        ))}
      </section>

      <nav className="ui-tabs-list submission-filters" aria-label="Filter submissions">
        {filters.map((filter) => (
          <Link key={filter.key} className="ui-tab" href={filter.key === "all" ? "/my-submissions" : `/my-submissions?status=${filter.key}`} aria-current={filter.key === activeFilter.key ? "page" : undefined}>
            {filter.label}<span className="ui-tab-count">{countFor(filter.statuses)}</span>
          </Link>
        ))}
      </nav>

      {result.items.length ? (
        <div className="submission-items">
          {result.items.map((submission) => {
            const catalogStatus = submission.publishedTrack?.status;
            const meta = submission.status === "APPROVED" && catalogStatus !== "PUBLISHED"
              ? { label: "Approved · not public", tone: "warning" as const, description: catalogStatus === "TAKEN_DOWN" ? "This submission was approved, but the recording was taken down after a rights review." : catalogStatus ? "This submission was approved, but its recording is not currently public." : "This submission was approved, but its recording has since been deleted. The submission remains as review history." }
              : statusMeta[submission.status];
            const StatusIcon = meta.tone === "success" ? CircleCheck : meta.tone === "danger" ? CircleX : meta.tone === "warning" ? CircleAlert : Clock3;
            return (
              <article className="submission-item" data-status={submission.status.toLowerCase()} key={String(submission._id)}>
                <div className="submission-item-head">
                  <span className="submission-item-icon" aria-hidden="true"><FileAudio size={20} /></span>
                  <div className="submission-item-title">
                    <h2>{submission.title}</h2>
                    <p>{submission.artistName} · {submission.language}{submission.albumTitle ? ` · ${submission.albumTitle}` : ""}</p>
                  </div>
                  <span className="ui-badge" data-tone={meta.tone}><StatusIcon size={13} aria-hidden="true" /> {meta.label}</span>
                </div>
                <ol className="submission-timeline" aria-label="Review progress">
                  {timelineFor(submission.status).map((step) => <li key={step.label} data-state={step.state}><span aria-hidden="true" />{step.label}</li>)}
                </ol>
                <p className="submission-item-status">{meta.description}</p>
                {submission.reviewNote ? (
                  <div className="submission-note">
                    <MessageSquareQuote size={17} aria-hidden="true" />
                    <div><strong>Reviewer note{submission.reviewedAt ? ` · ${formatDate(submission.reviewedAt)}` : ""}</strong><p>{submission.reviewNote}</p></div>
                  </div>
                ) : null}
                <div className="submission-item-foot">
                  <span className="submission-dates">{submission.status === "DRAFT" || submission.status === "UPLOADING" ? "Started" : "Submitted"} {formatDate(submission.createdAt)}{submission.updatedAt && formatDate(submission.updatedAt) !== formatDate(submission.createdAt) ? ` · Updated ${formatDate(submission.updatedAt)}` : ""}</span>
                  <div className="submission-item-actions">
                    {submission.status === "APPROVED" && submission.publishedTrack?.status === "PUBLISHED" ? <Link className="ui-btn ui-btn-soft ui-btn-sm" href={`/tracks/${submission.publishedTrack.slug}`}><Headphones size={15} aria-hidden="true" /> Listen</Link> : null}
                    {submission.status === "CHANGES_REQUESTED" ? <Link className="ui-btn ui-btn-sm" href="/upload"><UploadCloud size={15} aria-hidden="true" /> Submit a revised version</Link> : null}
                    {(["DRAFT", "UPLOADING", "PENDING"] as string[]).includes(submission.status) ? <CancelSubmissionButton submissionId={String(submission._id)} title={submission.title} /> : null}
                  </div>
                </div>
              </article>
            );
          })}
          <Pagination href="/my-submissions" page={result.page} pages={result.pages} label="Your submissions" params={{ status: activeFilter.key === "all" ? undefined : activeFilter.key }} total={result.total} noun={["submission", "submissions"]} />
        </div>
      ) : countFor() === 0 ? (
        <div className="ui-empty">
          <span className="ui-empty-icon"><UploadCloud size={24} aria-hidden="true" /></span>
          <h2>Your recording journey starts here.</h2>
          <p>Submit an audio recording and you can follow its review status from this page.</p>
          <Link className="ui-btn" href="/upload"><Plus size={16} aria-hidden="true" /> Submit a nasheed</Link>
        </div>
      ) : (
        <div className="ui-empty">
          <span className="ui-empty-icon"><Search size={24} aria-hidden="true" /></span>
          <h2>Nothing in this view.</h2>
          <p>{page > 1 && result.total > 0 ? "This page is past the end of the list." : <>No submissions match the “{activeFilter.label}” filter right now.</>}</p>
          <Link className="ui-btn ui-btn-secondary" href="/my-submissions">Show all submissions</Link>
        </div>
      )}
    </main>
  );
}

function SubmissionsLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function MySubmissionsPage({ searchParams }: Props) {
  return <Suspense fallback={<SubmissionsLoading />}><MySubmissionsContent searchParams={searchParams} /></Suspense>;
}
