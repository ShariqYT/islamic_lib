import Link from "next/link";
import { ArrowRight, ArrowUpRight, AudioLines } from "lucide-react";
import { BrandLogo } from "@/app/ui/brand-logo";
import { FooterAccountLink } from "@/app/ui/footer-account-link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-callout page-width">
        <div><span className="footer-callout-label"><AudioLines size={16} aria-hidden="true" /> LESS NOISE. MORE SOUL.</span><h2>Your next moment<br /><span>of calm starts here.</span></h2></div>
        <Link className="button" href="/explore">Find your sound <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
      <div className="footer-main page-width">
        <div className="footer-brand-column">
          <Link className="brand footer-brand" href="/" aria-label="NasheedLibrary home"><BrandLogo /></Link>
          <p>Real voices. Meaningful words. A space to slow down and listen to what matters.</p>
          <Link className="footer-listen-link" href="/explore">Find your next listen <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
        <nav className="footer-link-group" aria-label="Discover">
          <h2>Discover</h2>
          <Link href="/explore">All music</Link><Link href="/trending">Trending</Link><Link href="/new-releases">New releases</Link><Link href="/stations">Mood stations</Link><Link href="/playlists">Public playlists</Link><Link href="/quran">Qur&apos;an</Link>
        </nav>
        <nav className="footer-link-group" aria-label="Community">
          <h2>Community</h2>
          <Link href="/creators">Creators</Link><Link href="/about">Our purpose</Link><Link href="/upload">Submit a nasheed</Link><Link href="/reminders">Reminders</Link><Link href="/ramadan">Ramadan &amp; Eid</Link><Link href="/app">Get the app</Link><FooterAccountLink />
        </nav>
        <nav className="footer-link-group" aria-label="Information">
          <h2>The important stuff</h2>
          <Link href="/copyright">Copyright</Link><Link href="/copyright/report">Report a rights concern</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>
        </nav>
      </div>
      <div className="footer-bottom page-width"><span>© NasheedLibrary</span><span className="footer-bottom-note"><span aria-hidden="true">✦</span> Made for meaningful listening.</span></div>
    </footer>
  );
}
