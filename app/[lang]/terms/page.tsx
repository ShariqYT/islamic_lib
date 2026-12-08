import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/terms",
    locale: isLocale(lang) ? lang : undefined,
    title: "Terms of use",
    description: "Rules for accounts, listening, playlists, and content submissions on IslamicLib.",
  });
}

export default function TermsPage() {
  return (
    <main className="subpage page-width legal-page">
      <div className="section-kicker"><span>USING THE LIBRARY</span><span className="kicker-line" /> TERMS</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Last updated October 15, 2026</p><h1>Listen and share<br /><em>responsibly.</em></h1><p className="subpage-lede">These terms describe the basic rules for using IslamicLib. By creating an account or using the service, you agree to follow them.</p></div>
      <section className="legal-sections">
        <article><h2>Accounts</h2><p>Keep your account details accurate, protect your sign-in credentials, and tell us through the available account controls if you no longer want to use the service. You are responsible for activity performed through your account. We may suspend access when needed to protect people, the catalog, or the service.</p></article>
        <article><h2>Listening and playlists</h2><p>You may stream recordings that are currently published through the service for personal, non-commercial listening. Do not extract, redistribute, sell, publicly perform, or bypass access controls for recordings. Playlist visibility controls sharing of the playlist page; they do not grant ownership or separate rights to its recordings.</p></article>
        <article><h2>Submitting content</h2><p>Submit only recordings, artwork, lyrics, translations, descriptions, and credits that you own or are authorized to provide. Keep rights statements accurate. Review is required before submitted audio or artwork appears in the public catalog. We may request changes, decline a submission, remove content, or restrict access when a rights, safety, or quality issue requires it.</p></article>
        <article><h2>Permission to review and operate</h2><p>You keep ownership of content you submit. You authorize IslamicLib and its service providers to store, copy, review, display to authorized reviewers, and technically process your submission for operating the review workflow. If approved, you also authorize the service to host and stream the approved materials as part of the public catalog. This permission is non-exclusive and lasts while the relevant materials are hosted; it does not transfer ownership.</p></article>
        <article><h2>Creator profiles</h2><p>Creator profile details are private during review. If a profile is verified, its display name, biography, public links, and approved recordings attributed to the creator account are displayed publicly. Verification confirms the profile only; each recording follows its separate submission and rights review.</p></article>
        <article><h2>Offline listening</h2><p>Only recordings whose rights holder has separately authorized offline listening can be saved. Offline audio is stored on your device for personal, non-commercial listening. Do not copy it elsewhere, extract it for redistribution, or share it outside the service. Remove offline recordings from the device when you no longer need them.</p></article>
        <article><h2>Rights complaints</h2><p>If you believe content infringes your rights, use the <Link href="/copyright/report">copyright report form</Link>. Review decisions may hide or remove catalog material while a claim is assessed. Knowingly false or abusive reports may be rejected.</p></article>
        <article><h2>Service availability</h2><p>We work to keep the library available, but do not promise uninterrupted service or permanent availability of any recording. We may update features and these terms; continued use after an update means you accept the revised terms. Nothing here removes rights that cannot be waived under applicable law.</p></article>
        <article><h2>Questions</h2><p>The service currently has no separate general support contact form. Rights concerns can be sent through the dedicated report flow.</p></article>
      </section>
    </main>
  );
}
