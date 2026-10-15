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
          <h2 id="upload-heading">Share your nasheed</h2>
          <p className="auth-description">Add the details and upload your audio directly to private storage. It will not appear in the catalog until it has been reviewed.</p>
          <UploadForm />
        </section>
      </div>
    </main>
  );
}

function UploadLoading() {
  return <main className="subpage page-width"><p className="subpage-lede">Checking your account…</p></main>;
}

export const instant = false;

export default function UploadPage() {
  return <Suspense fallback={<UploadLoading />}><UploadContent /></Suspense>;
}
