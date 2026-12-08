import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/about",
    locale: isLocale(lang) ? lang : undefined,
    title: "Our purpose",
    description: "Learn why IslamicLib is being built and how its catalog will be cared for.",
  });
}

export default function AboutPage() {
  return (
    <main className="subpage about-page page-width">
      <div className="section-kicker"><span>OUR PURPOSE</span><span className="kicker-line" /> A SPACE FOR THE COMMUNITY</div>
      <div className="about-lead">
        <p className="eyebrow"><span className="eyebrow-dot" /> Built with care</p>
        <h1>Some songs<br />become <em>part of us.</em></h1>
        <p className="subpage-lede">IslamicLib is being built as a dedicated home for nasheed listeners and creators: a place where discovery feels considered and the people behind each recording are recognized.</p>
      </div>
      <div className="about-grid">
        <article>
          <span className="about-index">01 / LISTENERS</span>
          <h2>Find meaning<br />in the listening.</h2>
          <p>We want to make it easier to explore by language, artist, and the words that give each nasheed its meaning.</p>
        </article>
        <article>
          <span className="about-index">02 / CREATORS</span>
          <h2>Give every voice<br />its due credit.</h2>
          <p>Clear attribution and a review process are part of the foundation. Recordings will only be published after an authorized review.</p>
        </article>
        <article>
          <span className="about-index">03 / COMMUNITY</span>
          <h2>Build a library<br />that earns trust.</h2>
          <p>Privacy for pending work, careful rights handling, and responsible moderation should be built into the experience from the start.</p>
        </article>
      </div>
      <section className="about-note">
        <span className="about-index">WHERE WE ARE TODAY</span>
          <p>The catalog is growing one reviewed recording at a time. Accounts, streaming, submissions, private review, and catalog discovery are available; creator and moderation tools continue to grow.</p>
        <Link className="text-link dark-link" href="/explore">View the collection status <span aria-hidden="true">→</span></Link>
      </section>
    </main>
  );
}
