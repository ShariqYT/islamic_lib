import { ArrowRight as UiArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/about",
    title: "About IslamicLib",
    description: "Discover IslamicLib's nasheed catalog, listening tools, creator submissions, and resources for worship.",
  });
}

export default function AboutPage() {
  return (
    <main className="subpage about-page page-width">
      <div className="section-kicker"><span>ABOUT ISLAMICLIB</span><span className="kicker-line" /> A SPACE FOR THE COMMUNITY</div>
      <div className="about-lead">
        <p className="eyebrow"><span className="eyebrow-dot" /> Listen, discover, reflect</p>
        <h1>A thoughtful home<br />for <em>meaningful listening.</em></h1>
        <p className="subpage-lede">IslamicLib brings nasheeds, artist credits, and Islamic resources together in one place. Explore the catalog, listen with lyrics where available, and find tools for reflection and worship.</p>
      </div>
      <div className="about-grid">
        <article>
          <span className="about-index">01 / DISCOVER &amp; LISTEN</span>
          <h2>Find a recording<br />that speaks to you.</h2>
          <p>Browse recordings, artists, and albums. Sign in to listen, create playlists, and follow synchronized lyrics or translations when they have been provided.</p>
          <Link className="text-link" href="/explore">Explore the catalog <UiArrowRight size={16} aria-hidden="true" /></Link>
        </article>
        <article>
          <span className="about-index">02 / CREATORS</span>
          <h2>Give every voice<br />its due credit.</h2>
          <p>Creators can submit recordings and supporting details for review. Published pages identify the people behind the work; rights questions can be reported to the team.</p>
          <Link className="text-link" href="/creators">For creators <UiArrowRight size={16} aria-hidden="true" /></Link>
        </article>
        <article>
          <span className="about-index">03 / REFLECT</span>
          <h2>Make space<br />for reflection.</h2>
          <p>Read the Qur&apos;an and explore du&apos;as, prayer guidance, and other worship resources alongside the listening library.</p>
          <Link className="text-link" href="/quran">Open the Qur&apos;an reader <UiArrowRight size={16} aria-hidden="true" /></Link>
        </article>
      </div>
      <section className="about-note">
        <span className="about-index">LISTEN YOUR WAY</span>
        <p>Use IslamicLib on the web or explore the Windows and Android apps. Features and availability can differ by platform; downloads and offline saving depend on the recording&apos;s permissions. The library continues to grow as recordings are reviewed and published.</p>
        <Link className="text-link dark-link" href="/app">Explore the apps <UiArrowRight size={16} aria-hidden="true" /></Link>
      </section>
    </main>
  );
}
