import { Suspense } from "react";
import { connection } from "next/server";
import { WebsiteStatsPanel } from "@/app/ui/website-stats";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return pageMetadata({ path: "/stats", locale: isLocale(lang) ? lang : undefined, title: "IslamicLib statistics", description: "Explore IslamicLib's public catalog, listening and download statistics." });
}
async function Stats() { await connection(); return <WebsiteStatsPanel />; }
export default function StatsPage() {
  return <main className="page-width subpage website-stats-page"><div className="section-kicker">OUR COMMUNITY</div><h1>IslamicLib in numbers</h1><p>Recorded activity and the catalog we share together.</p><Suspense fallback={<p>Loading statistics…</p>}><Stats /></Suspense></main>;
}
