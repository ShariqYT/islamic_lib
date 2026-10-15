import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { UploadForm } from "@/app/upload/upload-form";

export const metadata = { title: "Submit a nasheed", robots: { index: false, follow: false } };

async function UploadContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fupload");
  if (!hasPermission(session.user.role, "submission:create")) redirect("/library");

  return (
    <main className="subpage page-width upload-page">
      <div className="section-kicker"><span>CREATOR SPACE</span><span className="kicker-line" /> PRIVATE REVIEW</div>
      <div className="auth-page auth-page-single upload-layout">
        <section className="auth-card" aria-labelledby="upload-heading">
          <p className="eyebrow"><span className="eyebrow-dot" /> Submit for review</p>
          <h1 id="upload-heading">A voice worth<br /><em>sharing.</em></h1>
          <p className="auth-description">From your recording to someone’s next meaningful listen. Add the details, bring your audio, and send it for a thoughtful review.</p><div className="upload-trust-note">Private by default · Reviewed before publishing · Your credits stay with your work</div>
          <UploadForm />
        </section>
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
