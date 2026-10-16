import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { BrandLogo } from "@/app/ui/brand-logo";
import { SiteNavigation } from "@/app/ui/site-navigation";
import { ThemeToggle } from "@/app/ui/theme-toggle";
import { HeaderAuthActions } from "@/app/ui/header-auth-actions";

/** Rendered inside the root layout's AuthSessionProvider. */
export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="NasheedLibrary home"><BrandLogo /></Link>
        <Suspense fallback={<div className="site-navigation"><nav className="main-nav" aria-label="Main navigation"><Link href="/">Discover</Link><Link href="/explore">Explore</Link><Link href="/trending">Trending</Link><Link href="/new-releases">New releases</Link><Link href="/quran">Qur&apos;an</Link></nav><span className="nav-toggle" aria-hidden="true" /></div>}>
          <SiteNavigation />
        </Suspense>
        <div className="header-actions">
          <Link className="header-search" href="/search" aria-label="Search the library"><Search size={17} aria-hidden="true" /><span>Search</span></Link>
          <ThemeToggle />
          <Suspense fallback={<span className="header-auth-placeholder" aria-hidden="true" />}>
            <HeaderAuthActions />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
