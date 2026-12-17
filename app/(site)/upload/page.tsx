import { ArrowRight as UiArrowRight } from "lucide-react";
import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BadgeCheck, CircleCheck, FileAudio, Lock, Scale, FileText as ContextIcon, UploadCloud } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { UploadForm } from "@/app/(site)/upload/upload-form";

export const metadata = { title: "Submit a nasheed", robots: { index: false, follow: false } };

async function UploadContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fupload");
  if (!hasPermission(session.user.role, "submission:create")) redirect("/library");

  return (
    <main className="subpage page-width upload-page">
      <div className="section-kicker"><span>CREATOR SPACE</span><span className="kicker-line" /> PRIVATE REVIEW</div>
      <header className="upload-hero">
        <p className="eyebrow"><span className="eyebrow-dot" /> Submit for review</p>
        <h1 id="upload-heading">A voice worth <em>sharing.</em></h1>
        <p className="subpage-lede">From your recording to someone’s next meaningful listen. Add the details, bring your audio, and send it for a thoughtful review.</p>
        <ul className="upload-trust" aria-label="How submissions are handled">
          <li><Lock size={14} aria-hidden="true" /> Private by default</li>
          <li><BadgeCheck size={14} aria-hidden="true" /> Reviewed before publishing</li>
          <li><ContextIcon size={14} aria-hidden="true" /> Your credits stay with your work</li>
        </ul>
      </header>
      <div className="upload-shell">
        <section className="upload-card" aria-labelledby="upload-heading">
          <UploadForm />
        </section>
        <aside className="upload-aside" aria-label="Submission guide">
          <section className="upload-guide">
            <h2><UploadCloud size={17} aria-hidden="true" /> How review works</h2>
            <ol>
              <li><strong>Upload privately</strong><span>Your recording is stored in a private bucket — never public until approved.</span></li>
              <li><strong>A reviewer listens</strong><span>The team checks audio quality, recording details, lyrics, and rights.</span></li>
              <li><strong>You hear back</strong><span>Approval, requested changes, or a decision note arrive in your notifications.</span></li>
            </ol>
          </section>
          <section className="upload-guide">
            <h2><FileAudio size={17} aria-hidden="true" /> Before you upload</h2>
            <ul>
              <li><CircleCheck size={15} aria-hidden="true" /> Audio up to 100 MB (MP3, AAC, FLAC, M4A, Ogg, WAV, WebM)</li>
              <li><CircleCheck size={15} aria-hidden="true" /> Recommended cover: 1200 × 1200 px (1:1), up to 5 MB (JPEG, PNG, WebP)</li>
              <li><CircleCheck size={15} aria-hidden="true" /> Lyrics and translation are optional but help listeners</li>
            </ul>
          </section>
          <section className="upload-guide upload-guide-muted">
            <h2><Scale size={17} aria-hidden="true" /> Rights &amp; permissions</h2>
            <p>Only submit recordings you own or are authorized to share. Read our <Link href="/copyright">copyright policy</Link> and <Link href="/terms">terms</Link>.</p>
            <Link className="ui-link" href="/my-submissions">Track your submissions <UiArrowRight size={16} aria-hidden="true" /></Link>
          </section>
        </aside>
      </div>
    </main>
  );
}

function UploadLoading() {
  return <PageLoading variant="upload" label="Preparing your upload studio" />;
}

export const instant = false;

export default function UploadPage() {
  return <Suspense fallback={<UploadLoading />}><UploadContent /></Suspense>;
}
