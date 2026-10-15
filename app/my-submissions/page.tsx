import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listMySubmissions } from "@/lib/submissions/service";
import Link from "next/link";
import { CancelSubmissionButton } from "@/app/my-submissions/cancel-submission-button";

export const metadata = { title: "My submissions", robots: { index: false, follow: false } };

async function MySubmissionsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fmy-submissions");
  const result = await listMySubmissions(session.user.id);

  return (
    <main className="subpage page-width my-submissions-page">
      <div className="section-kicker"><span>YOUR SUBMISSIONS</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Review progress</p>
        <h1>Your work,<br /><em>handled with care.</em></h1>
        <p className="subpage-lede">Every recording is checked before it joins the public catalog.</p>
      </div>
      <div className="submission-list">
        {result.items.length ? result.items.map((submission) => (
          <article className="submission-card" key={String(submission._id)}>
            <div><p className="eyebrow">{submission.artistName}</p><h2>{submission.title}</h2><p className="track-meta">{submission.language}{submission.albumTitle ? ` · ${submission.albumTitle}` : ""}</p></div>
            <div className="submission-status"><span className={`status-pill status-${submission.status.toLowerCase()}`}>{submission.status.replaceAll("_", " ")}</span>
              {submission.reviewNote && <p>{submission.reviewNote}</p>}
            </div>
            {(["DRAFT", "UPLOADING", "PENDING"] as string[]).includes(submission.status) && <CancelSubmissionButton submissionId={String(submission._id)} title={submission.title} />}
          </article>
        )) : (
          <div className="catalog-empty submission-empty"><span className="empty-label">NOTHING SUBMITTED YET</span><h2>Your music starts here.</h2><p>Submit an audio recording and you can follow its review status from this page.</p><Link className="button button-dark" href="/upload">Submit a nasheed <span aria-hidden="true">→</span></Link></div>
        )}
      </div>
    </main>
  );
}

function SubmissionsLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function MySubmissionsPage() {
  return <Suspense fallback={<SubmissionsLoading />}><MySubmissionsContent /></Suspense>;
}
