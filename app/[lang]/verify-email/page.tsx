import { PageLoading } from "@/app/ui/page-loading";
import type { Metadata } from "next";
import { Suspense } from "react";
import { MailCheck } from "lucide-react";
import { VerifyEmailForm } from "@/app/[lang]/verify-email/verify-form";
import { VerificationCodeForm } from "@/app/[lang]/verify-email/verification-code-form";

export const metadata: Metadata = { title: "Verify email", robots: { index: false, follow: false } };

async function VerifyEmailContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; email?: string | string[] }>;
}) {
  const query = await searchParams;
  const token = typeof query.token === "string" ? query.token : "";
  const email = typeof query.email === "string" ? query.email : "";

  return (
    <main className="auth-page auth-page-single page-width">
      <section className="auth-card" aria-labelledby="verify-title">
        <span className="auth-single-icon" aria-hidden="true"><MailCheck size={24} /></span>
        <p className="section-kicker"><span>ONE LAST STEP</span><span className="kicker-line" /></p>
        <h2 id="verify-title">Verify your email</h2>
        {token ? <VerifyEmailForm token={token} /> : <VerificationCodeForm initialEmail={email} />}
      </section>
    </main>
  );
}

function VerifyEmailLoading() {
  return <PageLoading variant="auth" label="Preparing secure sign-in" />;
}

export default function VerifyEmailPage(props: {
  searchParams: Promise<{ token?: string | string[]; email?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<VerifyEmailLoading />}>
      <VerifyEmailContent searchParams={props.searchParams} />
    </Suspense>
  );
}
