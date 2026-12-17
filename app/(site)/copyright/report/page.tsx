import { ArrowLeft as UiArrowLeft } from "lucide-react";
import { PageLoading } from "@/app/ui/page-loading";
import { Suspense } from "react";
import Link from "next/link";
import { CopyrightReportForm } from "@/app/(site)/copyright/report/report-form";

export const metadata = {
  title: "Report a rights concern",
  description: "Submit a copyright or rights concern about content in the IslamicLib catalog.",
  robots: { index: false, follow: false },
};

export default function CopyrightReportPage() {
  return (
    <main className="subpage page-width copyright-report-page">
      <div className="section-kicker"><span>RIGHTS AND CREDITS</span><span className="kicker-line" /> REPORT A CONCERN</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Copyright report</p>
        <h1>Tell us what<br /><em>needs review.</em></h1>
        <p className="subpage-lede">Use this form if you own or are authorized to represent rights in work listed here. Reports are reviewed by the moderation team.</p>
      </div>
      <section className="auth-card copyright-report-card" aria-label="Copyright report form">
        <Suspense fallback={<PageLoading variant="inline" label="Preparing your form" />}><CopyrightReportForm /></Suspense>
      </section>
      <p className="copyright-report-note">Submitting a report does not automatically remove a recording. The team reviews each report and records its decision. Please include enough detail to identify the work and explain your rights.</p>
      <p className="settings-back"><Link className="text-link dark-link" href="/explore"><UiArrowLeft size={16} aria-hidden="true" /> Back to the library</Link></p>
    </main>
  );
}
