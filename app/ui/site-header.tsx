import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { BrandLogo } from "@/app/ui/brand-logo";
import { SiteNavigation } from "@/app/ui/site-navigation";
import { ThemeToggle } from "@/app/ui/theme-toggle";
import { HeaderAuthActions } from "@/app/ui/header-auth-actions";
import { LanguageSwitcher } from "@/app/ui/language-switcher";
import { getDictionary } from "@/lib/i18n/server";

/** Rendered inside the root layout's AuthSessionProvider. */
export async function SiteHeader() {
  const t = await getDictionary();
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label={t.header.home}><BrandLogo /></Link>
        <Suspense fallback={<div className="site-navigation"><nav className="main-nav" aria-label={t.nav.main}><Link href="/">{t.nav.discover}</Link><Link href="/explore">{t.nav.explore}</Link><Link href="/trending">{t.nav.trending}</Link><Link href="/new-releases">{t.nav.newReleases}</Link><Link href="/quran">{t.nav.quran}</Link><Link href="/prayer-guide">Prayer</Link><Link href="/dua">Dua</Link></nav><span className="nav-toggle" aria-hidden="true" /></div>}>
          <SiteNavigation />
        </Suspense>
        <div className="header-actions">
          <Link className="header-search" href="/search" aria-label={t.header.searchLibrary}><Search size={17} aria-hidden="true" /><span>{t.nav.search}</span></Link>
          <LanguageSwitcher />
          <ThemeToggle />
          <Suspense fallback={<span className="header-auth-placeholder" aria-hidden="true" />}>
            <HeaderAuthActions />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
