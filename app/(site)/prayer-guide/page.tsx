import type { Metadata } from "next";
import { WorshipShell } from "@/app/ui/worship-shell";
import { PrayerGuide } from "./prayer-guide";
import { pageMetadata } from "@/lib/seo/site";
export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/prayer-guide",
    title: "Hanafi Prayer & Namaz Guide",
    description: "Learn the prayer with a gentle animated walkthrough, Arabic recitations, transliteration and meanings.",
  });
}
export default function PrayerGuidePage() { return <WorshipShell><PrayerGuide /></WorshipShell>; }
