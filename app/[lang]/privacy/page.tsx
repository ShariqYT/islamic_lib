import type { Metadata } from "next";
import Link from "next/link";
import { VisitorPrivacyChoice } from "@/app/ui/visitor-stats";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/privacy",
    locale: isLocale(lang) ? lang : undefined,
    title: "Privacy",
    description: "How IslamicLib handles account, listening, submission, and rights-report information.",
  });
}

export default function PrivacyPage() {
  return (
    <main className="subpage page-width legal-page">
      <div className="section-kicker"><span>YOUR INFORMATION</span><span className="kicker-line" /> PRIVACY</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Last updated December 6, 2026</p><h1>Privacy, handled<br /><em>with care.</em></h1><p className="subpage-lede">This page explains the information IslamicLib uses to run accounts, play approved recordings, review submissions, and respond to rights reports.</p></div>
      <section className="legal-sections">
        <article><h2>Information you provide</h2><p>When you create an account, we store your name, email address, and a password hash. Account settings and security actions may store a replacement email address temporarily, password-reset or verification token hashes, and the time an address was verified. We do not store your plaintext password.</p></article>
        <article><h2>Your library and listening</h2><p>Saved tracks, albums, follows, playlists, and listening history are associated with your account so those features work across signed-in sessions. Listening records include the track, playback session, progress, and time. Private playlists are visible only to their owner; public and unlisted playlists follow the visibility you select.</p></article>
        <article><h2>Offline recordings</h2><p>If you save an eligible recording for offline listening, its audio and basic track details are stored in this browser on your device. Offline recordings are not uploaded to your account or synchronized to other devices. They remain until you remove them from the offline recordings page or clear this browser&apos;s site data; browser storage may also be cleared by your device.</p></article>
        <article><h2>Submissions and rights reports</h2><p>Submission metadata, rights declarations, review notes, and moderation history are kept so reviewers can evaluate content and maintain the catalog. Unapproved audio and artwork stay in private storage. Copyright reports and any evidence you choose to provide are available to authorized reviewers. A report may be retained to document a rights decision.</p></article>
        <article><h2>Verified creator profiles</h2><p>Creator profile details are visible only to authorized reviewers while pending. If a profile is verified, its display name, biography, website and social links, and currently published recordings attributed to that account appear on the public creator directory and profile. Editing a verified profile hides it from the directory until the changed details are reviewed again.</p></article>
        <article><h2>Anonymous visitor statistics</h2><p>To estimate how many browsers visit, the site stores a random identifier in this browser and records a hash of it in our database. We do not associate that record with your account, browsing history, or pages viewed. This is an estimate: clearing site data or using another browser can count again. Hosting and rate-limiting services may process network addresses to protect the site. Global Privacy Control and Do Not Track are respected.</p><p>You can turn counting off below. We try to remove this browser’s recorded identifier when you opt out; if the request fails, counting remains off but the existing record may remain.</p><VisitorPrivacyChoice /></article>
        <article><h2>Security and operations</h2><p>We use rate-limit records, session versions, and audit records to protect accounts and document sensitive administrative actions. Email delivery is handled server-side. The application uses hosting, database, email, and private-file storage providers to operate; those providers receive the information needed to deliver their services.</p></article>
        <article><h2>Retention and deletion</h2><p>You can request account deletion in Settings. Deletion removes account library data and eligible private submissions and invalidates sessions. Published catalog records and moderation or copyright history may be retained to preserve attribution, document decisions, and process rights claims; identifying account references are removed or anonymized where the workflow allows.</p></article>
        <article><h2>Your choices</h2><p>You can change your display name, manage saved items and playlists, withdraw an eligible submission, and delete your account from the available account pages. Use the <Link href="/copyright/report">copyright report form</Link> for a rights concern. Do not upload material unless you own it or have permission to submit it.</p></article>
        <article><h2>Changes and questions</h2><p>We may update this page as the service changes. The date above identifies the latest revision. The service currently provides no separate privacy request form for requests outside the account and copyright workflows.</p></article>
      </section>
    </main>
  );
}
