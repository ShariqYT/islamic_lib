import Link from "next/link";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/copyright",
    locale: isLocale(lang) ? lang : undefined,
    title: "Copyright and rights",
    description: "How to submit a copyright or ownership concern about a IslamicLib recording.",
  });
}

export default function CopyrightPage() {
  return (
    <main className="subpage page-width legal-page">
      <div className="section-kicker"><span>RIGHTS AND ATTRIBUTION</span><span className="kicker-line" /> COPYRIGHT</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> A clear path for rights holders</p><h1>Raise a rights<br /><em>concern.</em></h1><p className="subpage-lede">IslamicLib reviews submissions before publication and provides a dedicated report process for recordings that may use someone’s work without permission.</p></div>
      <section className="legal-sections">
        <article><h2>Report a recording</h2><p>Use the private report form to identify a published track, describe your rights and the concern, and provide contact details for follow-up. You may attach supporting evidence in PDF, JPEG, or PNG format.</p><Link className="button button-dark" href="/copyright/report">Open the rights report form</Link></article>
        <article><h2>What happens next</h2><p>An authorized reviewer can preview the report and any evidence, record a decision, and take down a linked recording when appropriate. Reports and decisions are retained as part of the moderation record. Filing a report does not itself establish that infringement occurred.</p></article>
        <article><h2>Submitting content</h2><p>Contributors must own or have permission to submit every recording and artwork item. The review queue keeps unapproved files private. Approved recordings are published with their submitted attribution and may be streamed by visitors.</p><p>See the <Link href="/terms">Terms of use</Link> and <Link href="/privacy">Privacy page</Link> for related information.</p></article>
      </section>
    </main>
  );
}
