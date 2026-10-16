import { WorshipShell } from "@/app/ui/worship-shell";
import { PrayerGuide } from "./prayer-guide";
export const metadata = { title: "Hanafi Prayer & Namaz Guide", description: "Learn the prayer with a gentle animated walkthrough, Arabic recitations, transliteration and meanings.", alternates: { canonical: "/prayer-guide" } };
export default function PrayerGuidePage() { return <WorshipShell><PrayerGuide /></WorshipShell>; }
