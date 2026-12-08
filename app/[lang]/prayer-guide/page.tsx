import type { Metadata } from "next";
import { WorshipShell } from "@/app/ui/worship-shell";
import { PrayerGuide } from "./prayer-guide";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/prayer-guide",
    locale: isLocale(lang) ? lang : undefined,
    title: "Hanafi Prayer & Namaz Guide",
    description: "Learn the prayer with a gentle animated walkthrough, Arabic recitations, transliteration and meanings.",
  });
}
export default function PrayerGuidePage() { return <WorshipShell><PrayerGuide /></WorshipShell>; }
