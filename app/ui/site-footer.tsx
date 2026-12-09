import Link from "next/link";
import { ArrowRight, ArrowUpRight, AudioLines } from "lucide-react";
import { BrandLogo } from "@/app/ui/brand-logo";
import { FooterAccountLink } from "@/app/ui/footer-account-link";
import { LanguageSwitcher } from "@/app/ui/language-switcher";
import { getDictionary } from "@/lib/i18n/server";

export async function SiteFooter() {
  const t = await getDictionary();
  const f = t.footer;
  return (
    <footer className="site-footer">
      <div className="footer-callout page-width">
        <div><span className="footer-callout-label"><AudioLines size={16} aria-hidden="true" /> {f.kicker}</span><h2>{f.titleLine1}<br /><span>{f.titleLine2}</span></h2></div>
        <Link className="button" href="/explore">{f.findYourSound} <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
      <div className="footer-main page-width">
        <div className="footer-brand-column">
          <Link className="brand footer-brand" href="/" aria-label={t.header.home}><BrandLogo id="il-footer" /></Link>
          <p>{f.tagline}</p>
          <Link className="footer-listen-link" href="/explore">{f.findNextListen} <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
        <nav className="footer-link-group" aria-label={f.discover}>
          <h2>{f.discover}</h2>
          <Link href="/explore">{f.allRecordings}</Link><Link href="/trending">{f.trending}</Link><Link href="/new-releases">{f.newReleases}</Link><Link href="/stations">{f.stations}</Link><Link href="/playlists">{f.playlists}</Link><Link href="/quran">{f.quran}</Link><Link href="/prayer-guide">Prayer / Namaz guide</Link><Link href="/dua">Dua & daily reflection</Link>
        </nav>
        <nav className="footer-link-group" aria-label={f.community}>
          <h2>{f.community}</h2>
          <Link href="/creators">{f.creators}</Link><Link href="/about">{f.purpose}</Link><Link href="/upload">{f.submit}</Link><Link href="/reminders">{f.reminders}</Link><Link href="/ramadan">{f.ramadan}</Link><Link href="/app">{f.getApp}</Link><FooterAccountLink />
        </nav>
        <nav className="footer-link-group" aria-label={f.information}>
          <h2>{f.information}</h2>
          <Link href="/copyright">{f.copyright}</Link><Link href="/feedback">{f.feedback}</Link><Link href="/copyright/report">{f.report}</Link><Link href="/#website-statistics">Statistics</Link><Link href="/privacy">{f.privacy}</Link><Link href="/terms">{f.terms}</Link>
        </nav>
      </div>
      <div className="footer-bottom page-width"><span>© IslamicLib</span><LanguageSwitcher variant="inline" /><span className="footer-bottom-note"><span aria-hidden="true">✦</span> {f.madeFor}</span></div>
    </footer>
  );
}
