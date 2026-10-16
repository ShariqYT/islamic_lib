import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BellRing, BookOpenText, Compass, HandHeart, Moon, Navigation, Sparkles } from "lucide-react";
import { auth } from "@/auth";
import { getDailySelections } from "@/lib/quran/data";
import { listReminders, type ReminderView } from "@/lib/reminders/service";
import { requestTimestamp } from "@/lib/request-time";
import { DailyVerseCard } from "@/app/quran/daily-verse-card";
import { ReminderManager } from "@/app/reminders/reminder-manager";
import { PrayerTimesCard } from "@/app/reminders/prayer-times-card";
import { DhikrCounter } from "@/app/reminders/dhikr-counter";
import { QiblaCompass } from "@/app/reminders/qibla-compass";
import { BackgroundReminders } from "@/app/reminders/background-reminders";

export const metadata = {
  title: "Reminders, verses and prayer times",
  description: "A verse and a du'a from the Qur'an every day, prayer times for where you are, a dhikr counter and gentle reminders that follow you across devices.",
  alternates: { canonical: "/reminders" },
};

async function Today() {
  await connection();
  const selections = await getDailySelections(new Date()).catch(() => []);
  return <DailyVerseCard selections={selections} showDua />;
}

async function Reminders() {
  await connection();
  const session = await auth().catch(() => null);
  const userId = session?.user?.id;
  let items: ReminderView[] = [];
  if (userId) items = await listReminders(userId).catch(() => []);
  return <ReminderManager initialItems={items} signedIn={Boolean(userId)} serverNow={requestTimestamp()} />;
}

const sections = [
  { href: "#today", label: "Today", icon: Sparkles },
  { href: "#your-reminders", label: "Your reminders", icon: BellRing },
  { href: "#prayer-times", label: "Prayer times", icon: Compass },
  { href: "#qibla", label: "Qibla", icon: Navigation },
  { href: "#dhikr", label: "Dhikr", icon: HandHeart },
] as const;

export default function RemindersPage() {
  return (
    <main className="reminders-page page-width">
      <header className="reminders-hero">
        <p className="quran-kicker"><BellRing size={14} aria-hidden="true" /> Reminders · Verses · Prayer</p>
        <h1>Small reminders,<br /><em>lasting light.</em></h1>
        <p className="reminders-lede">A verse and a du&apos;a from the Qur&apos;an each day, prayer times for where you are, a quiet dhikr counter and reminders that nudge you back to what matters.</p>
        <nav className="reminders-jump" aria-label="On this page">
          {sections.map(({ href, label, icon: Icon }) => <a key={href} href={href}><Icon size={14} aria-hidden="true" /> {label}</a>)}
          <Link href="/ramadan"><Moon size={14} aria-hidden="true" /> Ramadan &amp; Eid</Link>
          <Link href="/quran"><BookOpenText size={14} aria-hidden="true" /> Read the Qur&apos;an</Link>
        </nav>
      </header>

      <section id="today" className="reminders-section" aria-labelledby="today-title">
        <div className="reminders-section-head">
          <h2 id="today-title">Today</h2>
          <p>Changes every day at midnight, wherever you are.</p>
        </div>
        <Suspense fallback={<div className="daily-passages daily-passages-pair"><div className="daily-passages-skeleton" /><div className="daily-passages-skeleton" /></div>}>
          <Today />
        </Suspense>
      </section>

      <div className="reminders-grid">
        <div className="reminders-main">
          <section id="your-reminders" className="reminders-section" aria-labelledby="your-reminders-title">
            <div className="reminders-section-head">
              <h2 id="your-reminders-title">Your reminders</h2>
              <p>They ring while NasheedLibrary is open, in the background once you turn that on, and anywhere once you add them to your calendar.</p>
            </div>
            <BackgroundReminders />
            <Suspense fallback={<div className="reminder-skeleton" aria-hidden="true" />}>
              <Reminders />
            </Suspense>
          </section>
          <section id="dhikr" className="reminders-section" aria-labelledby="dhikr-title">
            <div className="reminders-section-head">
              <h2 id="dhikr-title">Dhikr counter</h2>
              <p>Tap the circle to count. Your tally stays on this device.</p>
            </div>
            <DhikrCounter />
          </section>
        </div>

        <aside className="reminders-side" aria-label="Prayer times">
          <section id="prayer-times" className="reminders-section" aria-labelledby="prayer-times-title">
            <div className="reminders-section-head">
              <h2 id="prayer-times-title">Prayer times</h2>
              <p>Calculated on your device.</p>
            </div>
            <PrayerTimesCard />
          </section>
          <section id="qibla" className="reminders-section" aria-labelledby="qibla-title">
            <div className="reminders-section-head">
              <h2 id="qibla-title">Qibla</h2>
              <p>Live on phones with a compass.</p>
            </div>
            <QiblaCompass />
          </section>
        </aside>
      </div>
    </main>
  );
}
