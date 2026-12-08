import { WorshipShell } from "@/app/ui/worship-shell";
import { PrayerGuide } from "./prayer-guide";
import { languageAlternates } from "@/lib/seo/site";
export const metadata = { title: "Hanafi Prayer & Namaz Guide", description: "Learn the prayer with a gentle animated walkthrough, Arabic recitations, transliteration and meanings.", alternates: { ...languageAlternates("/prayer-guide"), types: { "application/rss+xml": "/rss.xml" } } };
export default function PrayerGuidePage() { return <WorshipShell><PrayerGuide /></WorshipShell>; }
