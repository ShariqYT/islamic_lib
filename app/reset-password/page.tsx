import { PageLoading } from "@/app/ui/page-loading";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetForm } from "@/app/reset-password/reset-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

async function ResetPasswordContent({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const query = await searchParams;
  const token = typeof query.token === "string" ? query.token : "";
  return <ResetForm token={token} />;
}

function ResetPasswordLoading() {
  return <PageLoading variant="inline" label="Preparing secure sign-in" />;
}

export default function ResetPasswordPage(props: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  return (
    <main className="auth-page auth-page-single page-width">
      <section className="auth-card" aria-labelledby="reset-title">
        <p className="section-kicker"><span>ACCOUNT ACCESS</span><span className="kicker-line" /></p>
        <h2 id="reset-title">Choose a new password</h2>
        <Suspense fallback={<ResetPasswordLoading />}>
          <ResetPasswordContent searchParams={props.searchParams} />
        </Suspense>
      </section>
    </main>
  );
}
