import { ArrowLeft as UiArrowLeft } from "lucide-react";
import { PageLoading } from "@/app/ui/page-loading";
import { Suspense } from "react";
import Link from "next/link";
import { VerifyEmailChange } from "@/app/(site)/settings/verify-email/verify-email-change";

export const metadata = { title: "Confirm your new email", robots: { index: false, follow: false } };

export default function VerifyEmailChangePage() {
  return (
    <main className="subpage page-width email-verify-page">
      <div className="section-kicker"><span>ACCOUNT SECURITY</span><span className="kicker-line" /> EMAIL CHANGE</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Confirm the new address</p>
        <h1>One last step<br /><em>to update it.</em></h1>
        <p className="subpage-lede">We’ll verify the link, update your email, and sign out any existing sessions.</p>
      </div>
      <section className="auth-card email-verify-card" aria-label="Email change verification">
        <Suspense fallback={<PageLoading variant="inline" label="Preparing your form" />}><VerifyEmailChange /></Suspense>
      </section>
      <p className="settings-back"><Link className="text-link dark-link" href="/login"><UiArrowLeft size={16} aria-hidden="true" /> Go to sign in</Link></p>
    </main>
  );
}
