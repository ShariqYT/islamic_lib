import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { Suspense } from "react";
import { connection } from "next/server";
import { BellRing, BookOpenText, Compass, HandHeart, Moon, Navigation, Sparkles } from "lucide-react";
import { auth } from "@/auth";
import { getDailySelections } from "@/lib/quran/data";
import { listReminders, type ReminderView } from "@/lib/reminders/service";
import { requestTimestamp } from "@/lib/request-time";
import { DailyVerseCard } from "@/app/[lang]/quran/daily-verse-card";
import { ReminderManager } from "@/app/[lang]/reminders/reminder-manager";
import { PrayerTimesCard } from "@/app/[lang]/reminders/prayer-times-card";
import { DhikrCounter } from "@/app/[lang]/reminders/dhikr-counter";
import { QiblaCompass } from "@/app/[lang]/reminders/qibla-compass";
import { BackgroundReminders } from "@/app/[lang]/reminders/background-reminders";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/reminders",
    locale: isLocale(lang) ? lang : undefined,
    title: "Reminders, verses and prayer times",
    description: "A verse and a du'a from the Qur'an every day, prayer times for where you are, a dhikr counter and gentle reminders that follow you across devices.",
  });
}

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
  { href: "#today", key: "today", icon: Sparkles },
  { href: "#your-reminders", key: "yours", icon: BellRing },
  { href: "#prayer-times", key: "prayerTimes", icon: Compass },
  { href: "#qibla", key: "qibla", icon: Navigation },
  { href: "#dhikr", key: "dhikr", icon: HandHeart },
] as const;

export default async function RemindersPage() {
  const t = await getDictionary();
  const r = t.reminders;
  return (
    <main className="reminders-page page-width">
      <header className="reminders-hero">
        <p className="quran-kicker"><BellRing size={14} aria-hidden="true" /> {r.kicker}</p>
        <h1>{r.titleLine1}<br /><em>{r.titleLine2}</em></h1>
        <p className="reminders-lede">{r.lede}</p>
        <nav className="reminders-jump" aria-label={r.kicker}>
          <Link href="/prayer-guide"><BookOpenText size={14} /> Prayer / Namaz guide</Link>
          <Link href="/dua"><HandHeart size={14} /> Dua collection</Link>
          {sections.map(({ href, key, icon: Icon }) => <a key={href} href={href}><Icon size={14} aria-hidden="true" /> {r[key]}</a>)}
          <Link href="/ramadan"><Moon size={14} aria-hidden="true" /> {r.ramadan}</Link>
          <Link href="/quran"><BookOpenText size={14} aria-hidden="true" /> {r.readQuran}</Link>
        </nav>
      </header>

      <section id="today" className="reminders-section" aria-labelledby="today-title">
        <div className="reminders-section-head">
          <h2 id="today-title">{r.today}</h2>
          <p>{r.todayNote}</p>
        </div>
        <Suspense fallback={<div className="daily-passages daily-passages-pair"><div className="daily-passages-skeleton" /><div className="daily-passages-skeleton" /></div>}>
          <Today />
        </Suspense>
      </section>

      <div className="reminders-grid">
        <div className="reminders-main">
          <section id="your-reminders" className="reminders-section" aria-labelledby="your-reminders-title">
            <div className="reminders-section-head">
              <h2 id="your-reminders-title">{r.yours}</h2>
              <p>{r.yoursNote}</p>
            </div>
            <BackgroundReminders />
            <Suspense fallback={<div className="reminder-skeleton" aria-hidden="true" />}>
              <Reminders />
            </Suspense>
          </section>
          <section id="dhikr" className="reminders-section" aria-labelledby="dhikr-title">
            <div className="reminders-section-head">
              <h2 id="dhikr-title">{r.dhikr}</h2>
              <p>{r.dhikrNote}</p>
            </div>
            <DhikrCounter />
          </section>
        </div>

        <aside className="reminders-side" aria-label={r.prayerTimes}>
          <section id="prayer-times" className="reminders-section" aria-labelledby="prayer-times-title">
            <div className="reminders-section-head">
              <h2 id="prayer-times-title">{r.prayerTimes}</h2>
              <p>{r.prayerNote}</p>
            </div>
            <PrayerTimesCard />
          </section>
          <section id="qibla" className="reminders-section" aria-labelledby="qibla-title">
            <div className="reminders-section-head">
              <h2 id="qibla-title">{r.qibla}</h2>
              <p>{r.qiblaNote}</p>
            </div>
            <QiblaCompass />
          </section>
        </aside>
      </div>
    </main>
  );
}
