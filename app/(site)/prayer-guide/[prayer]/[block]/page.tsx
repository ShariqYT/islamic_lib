import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { findPrayerGuide, prayerGuides, guideHref } from "@/lib/worship/prayer-guides";
import { pageMetadata } from "@/lib/seo/site";
import { WorshipShell } from "@/app/ui/worship-shell";
import { RakahGuide } from "../../rakah-guide";

type Props = { params: Promise<{ prayer: string; block: string }> };
export function generateStaticParams() {
  return prayerGuides.map((guide) => ({ prayer: guide.prayerSlug, block: guide.block }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { prayer, block } = await params;
  const guide = findPrayerGuide(prayer, block);
  if (!guide) return { title: "Prayer guide not found", robots: { index: false, follow: false } };
  return pageMetadata({ path: guideHref(guide), title: `${guide.prayer}: ${guide.count} rak‘ahs ${guide.label}`, description: `A Hanafi ${guide.prayer} guide with a separate illustrated section for each of its ${guide.count} rak‘ahs.` });
}
async function GuideContent({ params }: Props) {
  const { prayer, block } = await params;
  const guide = findPrayerGuide(prayer, block);
  if (!guide) notFound();
  return <RakahGuide key={guide.id} guide={guide} />;
}

export default function PrayerDetailPage({ params }: Props) {
  return <WorshipShell><Suspense fallback={<main className="worship-page" aria-busy="true">Loading your prayer guide…</main>}><GuideContent params={params} /></Suspense></WorshipShell>;
}
