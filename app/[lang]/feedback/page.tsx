import type { Metadata } from "next";
import { BellRing, BookOpenCheck, Flag, Inbox, MessageSquareWarning } from "lucide-react";
import { getDictionary } from "@/lib/i18n/server";
import { FeedbackForm } from "@/app/ui/feedback-dialog";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/feedback",
    locale: isLocale(lang) ? lang : undefined,
    title: "Feedback & corrections",
    description: "Report a mistake in a Qur'an verse, a translation, a tafsir note, nasheed lyrics or anything else on IslamicLib. Every report is reviewed.",
  });
}

export default async function FeedbackPage() {
  const t = await getDictionary();
  const f = t.feedback;
  return (
    <main className="subpage feedback-page page-width">
      <header className="feedback-page-head">
        <p className="eyebrow"><span className="eyebrow-dot" /> {f.pageEyebrow}</p>
        <h1>{f.pageTitle}</h1>
        <p className="subpage-lede">{f.pageLead}</p>
      </header>
      <div className="feedback-page-grid">
        <section className="ui-card feedback-page-card" aria-labelledby="feedback-form-title">
          <div className="feedback-page-card-head">
            <span className="ui-dialog-icon" data-tone="warning"><MessageSquareWarning size={22} aria-hidden="true" /></span>
            <div>
              <h2 id="feedback-form-title">{f.title}</h2>
              <p>{f.description}</p>
            </div>
          </div>
          <FeedbackForm inline defaultKind="SITE" target={{ type: "page", ref: "/feedback", label: f.generalTarget }} />
        </section>
        <aside className="feedback-page-aside" aria-labelledby="feedback-how-title">
          <h2 id="feedback-how-title">{f.howTitle}</h2>
          <ol className="feedback-steps">
            <li><span aria-hidden="true"><Inbox size={16} /></span><p>{f.how1}</p></li>
            <li><span aria-hidden="true"><BookOpenCheck size={16} /></span><p>{f.how2}</p></li>
            <li><span aria-hidden="true"><BellRing size={16} /></span><p>{f.how3}</p></li>
          </ol>
          <p className="feedback-tip"><Flag size={14} aria-hidden="true" /> {f.howTip}</p>
        </aside>
      </div>
    </main>
  );
}
