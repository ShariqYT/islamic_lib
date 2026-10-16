import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, MailCheck, MailWarning, Settings } from "lucide-react";

export const metadata = { title: "Email preferences", robots: { index: false, follow: false } };

async function Message({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const failed = Boolean((await searchParams).error);
  return (
    <section className="route-state-card" aria-labelledby="unsubscribed-title">
      <span className="route-state-icon">{failed ? <MailWarning size={30} strokeWidth={1.5} /> : <MailCheck size={30} strokeWidth={1.5} />}</span>
      <p className="state-kicker">EMAIL PREFERENCES</p>
      <h1 id="unsubscribed-title">{failed ? <>This link didn&apos;t work.<br /><em>Try your settings.</em></> : <>You&apos;re unsubscribed.<br /><em>No more weekly digests.</em></>}</h1>
      <p>{failed ? "The unsubscribe link was incomplete or has changed. You can switch the weekly digest off in your account settings." : "You can turn the weekly digest back on any time from your account settings."}</p>
      <div className="route-state-actions">
        <Link className="ui-btn" href="/settings#notifications"><Settings size={16} aria-hidden="true" /> Email settings</Link>
      </div>
      <Link className="state-home-link" href="/"><ArrowLeft size={14} aria-hidden="true" /> Back to home</Link>
    </section>
  );
}

export default function UnsubscribedPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <main className="route-state page-width">
      <Suspense fallback={<section className="route-state-card" aria-hidden="true" />}><Message searchParams={searchParams} /></Suspense>
    </main>
  );
}
