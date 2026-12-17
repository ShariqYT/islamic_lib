"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/app/ui/i18n";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { CalendarDays, MapPin, Moon, MoonStar, PartyPopper, CalendarDays as ContextIcon, Sunrise, Sunset } from "lucide-react";
import { computePrayerTimes } from "@/lib/prayer/times";
import { currentSeason, daysBetween, formatHijri, hijriMonths, toHijri, upcomingIslamicEvents, type Season } from "@/lib/hijri/calendar";
import { useHydrated } from "@/app/ui/use-hydrated";
import { usePrayerSettings, type PrayerSettings } from "@/app/(site)/reminders/prayer-settings";
import { PrayerLocationSetup } from "@/app/(site)/reminders/prayer-location";

// A one-second clock for the live suhoor/iftar countdown (only mounted on this page).
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => { now = Date.now(); for (const notify of listeners) notify(); }, 1_000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) { clearInterval(timer); timer = undefined; }
  };
}
function useSecondClock() {
  return useSyncExternalStore(subscribe, () => now || (now = Date.now()), () => 0);
}

function clock(milliseconds: number) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function seasonCopy(season: Season, ramadanIn: number | null, ramadanStart: Date | null) {
  switch (season.kind) {
    case "ramadan": return { icon: MoonStar, title: "Ramadan Mubarak", detail: `Day ${season.day} of Ramadan${season.day >= 21 ? " · the last ten nights" : ""}`, tone: "ramadan" };
    case "eid-al-fitr": return { icon: PartyPopper, title: "Eid Mubarak!", detail: `Eid al-Fitr · day ${season.day}`, tone: "eid" };
    case "eid-al-adha": return { icon: PartyPopper, title: "Eid al-Adha Mubarak", detail: season.day === 1 ? "The day of sacrifice" : `Days of Tashreeq · day ${season.day}`, tone: "eid" };
    case "dhul-hijjah": return { icon: ContextIcon, title: "The best ten days", detail: `Day ${season.day} of Dhu al-Hijjah${season.day === 9 ? " · the Day of Arafah" : ""}`, tone: "hajj" };
    default: return {
      icon: Moon,
      title: ramadanIn !== null ? `Ramadan in ${ramadanIn} ${ramadanIn === 1 ? "day" : "days"}` : "Ramadan",
      detail: ramadanStart ? `Expected to begin around ${ramadanStart.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}` : "",
      tone: "waiting",
    };
  }
}

/** Today's Hijri date, the season, live suhoor/iftar times and the year's key dates. */
export function RamadanDashboard() {
  const hydrated = useHydrated();
  const { t } = useI18n();
  const tick = useSecondClock();
  const { settings } = usePrayerSettings();
  if (!hydrated || !tick) return <div className="ramadan-dashboard ramadan-dashboard-skeleton" aria-hidden="true"><span /><span /></div>;

  const today = new Date(tick);
  const timeZone = settings?.place.timeZone;
  const hijri = toHijri(today, timeZone);
  const season = currentSeason(hijri);
  const events = upcomingIslamicEvents(today, timeZone);
  const ramadan = events.find((event) => event.id === "ramadan");
  const ramadanIn = ramadan ? daysBetween(today, ramadan.date) : null;
  const copy = seasonCopy(season, ramadanIn, ramadan?.date ?? null);
  const Icon = copy.icon;

  return (
    <div className="ramadan-dashboard">
      <section className="ramadan-today" data-tone={copy.tone} aria-labelledby="ramadan-today-title">
        <span className="ramadan-today-icon" aria-hidden="true"><Icon size={26} /></span>
        <p className="ramadan-today-kicker" dir="auto">{t.ramadan.today} · {today.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}</p>
        <h2 id="ramadan-today-title" dir="ltr" lang="en">{formatHijri(hijri)}</h2>
        <p className="ramadan-today-arabic quran-text" lang="ar" dir="rtl">{formatHijri(hijri, "arabic")}</p>
        <div className="ramadan-season">
          <strong>{copy.title}</strong>
          {copy.detail ? <span>{copy.detail}</span> : null}
        </div>
        {season.kind === "ramadan" ? (
          <div className="ramadan-progress" role="img" aria-label={`Day ${season.day} of about 30`}>
            <span style={{ width: `${Math.min(100, (season.day / 30) * 100)}%` }} />
            {season.day < 21 ? <i style={{ left: "66.66%" }} title="The last ten nights" /> : null}
          </div>
        ) : null}
        <p className="ramadan-note">Dates follow the Umm al-Qura calendar and can differ by a day where you live, depending on the moon sighting.</p>
      </section>

      {settings ? <FastingTimes settings={settings} now={today} ramadan={season.kind === "ramadan"} t={t} /> : (
        <PrayerLocationSetup id="ramadan-city" icon={<Sunset size={22} />} title={t.ramadan.setupTitle} description={t.ramadan.setupBody} />
      )}

      <section className="ramadan-events" aria-labelledby="ramadan-events-title">
        <header><CalendarDays size={18} aria-hidden="true" /><h2 id="ramadan-events-title">{t.ramadan.yearAhead}</h2></header>
        <ol>
          {events.map((event) => {
            const days = daysBetween(today, event.date);
            return (
              <li key={event.id} data-event={event.id} data-soon={days <= 30 ? "true" : undefined}>
                <span className="ramadan-event-date"><strong>{event.date.toLocaleDateString("en", { day: "numeric" })}</strong><small>{event.date.toLocaleDateString("en", { month: "short" })}</small></span>
                <span className="ramadan-event-copy"><strong>{event.title}</strong><small>{event.detail}</small></span>
                <span className="ramadan-event-when">{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}<small>{event.day} {hijriMonths[event.month - 1].name}</small></span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function FastingTimes({ settings, now, ramadan, t }: { settings: PrayerSettings; now: Date; ramadan: boolean; t: Dictionary }) {
  const location = { latitude: settings.place.latitude, longitude: settings.place.longitude, method: settings.method, madhab: settings.madhab };
  const todayTimes = computePrayerTimes({ ...location, date: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12) });
  const tomorrowTimes = computePrayerTimes({ ...location, date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12) });
  const format = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: settings.place.timeZone });
  const beforeFajr = now < todayTimes.fajr;
  const fasting = !beforeFajr && now < todayTimes.maghrib;
  const suhoor = beforeFajr ? todayTimes.fajr : tomorrowTimes.fajr;
  const iftar = todayTimes.maghrib;
  const target = fasting ? iftar : suhoor;
  const label = fasting ? t.ramadan.iftarIn : t.ramadan.suhoorIn;
  const span = fasting ? iftar.getTime() - todayTimes.fajr.getTime() : 0;
  const elapsed = fasting ? now.getTime() - todayTimes.fajr.getTime() : 0;
  return (
    <section className="ramadan-fast" aria-labelledby="ramadan-fast-title">
      <header>
        <h2 id="ramadan-fast-title">{ramadan ? t.ramadan.todaysFast : t.ramadan.fastingTimes}</h2>
        <span className="prayer-place"><MapPin size={14} aria-hidden="true" /> {settings.place.label}</span>
      </header>
      <div className="ramadan-countdown" aria-live="off">
        <small>{label}</small>
        <strong>{clock(target.getTime() - now.getTime())}</strong>
        {fasting ? <span className="ramadan-fast-bar"><span style={{ width: `${Math.min(100, Math.max(0, (elapsed / span) * 100))}%` }} /></span> : null}
      </div>
      <dl className="ramadan-times">
        <div><dt><Sunrise size={16} aria-hidden="true" /> {t.ramadan.suhoorEnds}</dt><dd>{format.format(suhoor)}<small>{beforeFajr ? "Fajr today" : "Fajr tomorrow"}</small></dd></div>
        <div><dt><Sunset size={16} aria-hidden="true" /> {t.ramadan.iftar}</dt><dd>{format.format(fasting || beforeFajr ? iftar : tomorrowTimes.maghrib)}<small>{fasting || beforeFajr ? "Maghrib today" : "Maghrib tomorrow"}</small></dd></div>
      </dl>
      {!ramadan ? <p className="ramadan-note">Useful for voluntary fasts, such as Mondays and Thursdays, Ashura and the Day of Arafah.</p> : null}
    </section>
  );
}
