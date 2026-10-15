import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyEmailForm } from "@/app/verify-email/verify-form";
import { VerificationCodeForm } from "@/app/verify-email/verification-code-form";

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
        <p className="section-kicker"><span>ONE LAST STEP</span><span className="kicker-line" /></p>
        <h2 id="verify-title">Verify your email</h2>
        {token ? <VerifyEmailForm token={token} /> : <VerificationCodeForm initialEmail={email} />}
      </section>
    </main>
  );
}

function VerifyEmailLoading() {
  return (
    <main className="auth-page auth-page-single page-width" aria-busy="true">
      <section className="auth-card" aria-labelledby="verify-title">
        <p className="section-kicker"><span>ONE LAST STEP</span><span className="kicker-line" /></p>
        <h2 id="verify-title">Verify your email</h2>
        <p>Preparing email verification…</p>
      </section>
    </main>
  );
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
