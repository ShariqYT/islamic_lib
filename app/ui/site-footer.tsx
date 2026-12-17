import Link from "next/link";
import { ArrowRight, ArrowUpRight, AudioLines } from "lucide-react";
import { BrandLogo } from "@/app/ui/brand-logo";
import { FooterAccountLink } from "@/app/ui/footer-account-link";
import { getDictionary } from "@/lib/i18n/server";

export async function SiteFooter() {
  const t = await getDictionary();
  const f = t.footer;
  return (
    <footer className="site-footer">
      <div className="footer-callout page-width">
        <div className="footer-callout-copy">
          <span className="footer-callout-icon" aria-hidden="true"><AudioLines size={22} /></span>
          <div>
            <span className="footer-callout-label">{f.kicker}</span>
            <h2>{f.titleLine1}<br /><span>{f.titleLine2}</span></h2>
          </div>
        </div>
        <Link prefetch={false} className="button" href="/explore">{f.findYourSound} <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
      <div className="footer-main page-width">
        <div className="footer-brand-column">
          <Link prefetch={false} className="brand footer-brand" href="/" aria-label={t.header.home}><BrandLogo id="il-footer" /></Link>
          <p>{f.tagline}</p>
          <Link prefetch={false} className="footer-listen-link" href="/explore">{f.findNextListen} <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
        <nav className="footer-link-group" aria-label={f.discover}>
          <h2>{f.discover}</h2>
          <Link prefetch={false} href="/explore">{f.allRecordings}</Link><Link prefetch={false} href="/trending">{f.trending}</Link><Link prefetch={false} href="/new-releases">{f.newReleases}</Link><Link prefetch={false} href="/stations">{f.stations}</Link><Link prefetch={false} href="/playlists">{f.playlists}</Link><Link prefetch={false} href="/quran">{f.quran}</Link><Link prefetch={false} href="/prayer-guide">{t.workspace.prayerGuide}</Link><Link prefetch={false} href="/dua">{t.workspace.duaReflection}</Link>
        </nav>
        <nav className="footer-link-group" aria-label={f.community}>
          <h2>{f.community}</h2>
          <Link prefetch={false} href="/creators">{f.creators}</Link><Link prefetch={false} href="/about">{f.purpose}</Link><Link prefetch={false} href="/upload">{f.submit}</Link><Link prefetch={false} href="/reminders">{f.reminders}</Link><Link prefetch={false} href="/ramadan">{f.ramadan}</Link><Link prefetch={false} href="/app">{f.getApp}</Link><FooterAccountLink />
        </nav>
        <nav className="footer-link-group" aria-label={f.information}>
          <h2>{f.information}</h2>
          <Link prefetch={false} href="/copyright">{f.copyright}</Link><Link prefetch={false} href="/feedback">{f.feedback}</Link><Link prefetch={false} href="/copyright/report">{f.report}</Link><Link prefetch={false} href="/#website-statistics">Statistics</Link><Link prefetch={false} href="/privacy">{f.privacy}</Link><Link prefetch={false} href="/terms">{f.terms}</Link>
        </nav>
      </div>
      <div className="footer-bottom page-width"><span>© IslamicLib</span><span className="footer-bottom-note">{f.madeFor}</span></div>
    </footer>
  );
}
