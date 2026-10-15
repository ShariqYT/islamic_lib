import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/app/ui/brand-logo";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main page-width">
        <div className="footer-brand-column">
          <Link className="brand footer-brand" href="/" aria-label="NasheedLibrary home"><BrandLogo /></Link>
          <p>A quieter place to listen, discover, and stay close to the words.</p>
          <Link className="footer-listen-link" href="/explore">Find your next listen <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
        <nav className="footer-link-group" aria-label="Discover">
          <h2>Discover</h2>
          <Link href="/explore">All music</Link><Link href="/trending">Trending</Link><Link href="/new-releases">New releases</Link><Link href="/playlists">Public playlists</Link>
        </nav>
        <nav className="footer-link-group" aria-label="Community">
          <h2>Community</h2>
          <Link href="/creators">Creators</Link><Link href="/about">Our purpose</Link><Link href="/upload">Submit a nasheed</Link><Link href="/login">Sign in</Link>
        </nav>
        <nav className="footer-link-group" aria-label="Information">
          <h2>Information</h2>
          <Link href="/copyright">Copyright</Link><Link href="/copyright/report">Report a rights concern</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>
        </nav>
      </div>
      <div className="footer-bottom page-width"><span>© NasheedLibrary</span><span>Listen deeply. Discover respectfully.</span></div>
    </footer>
  );
}
