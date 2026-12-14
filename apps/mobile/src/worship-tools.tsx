import { ChoiceField } from './choice-field';
import { useMemo, useState } from 'react';
import { Hisn } from './hisn';
import { Compass } from './compass';
import { BookOpen, CalendarDays, ChevronDown, Navigation } from 'lucide-react';
import { Reminders, useReminders } from './reminders';
import { buildRakahs, compassPoint, formatHijri, prayerGuides, qiblaDirection, toHijri, upcomingIslamicEvents, type PrayerPlace } from '../../desktop/src/services/worship';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

export function WorshipTools({ place, date, reminders }: { place: PrayerPlace; date: Date; reminders: ReturnType<typeof useReminders> }) {
  const [guideId, setGuideId] = useState(prayerGuides[0]!.id);
  const [following, setFollowing] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [qiblaOpen, setQiblaOpen] = useState(false);
  const guide = prayerGuides.find((item) => item.id === guideId) ?? prayerGuides[0]!;
  const bearing = qiblaDirection(place.latitude, place.longitude);
  const events = useMemo(() => calendarOpen ? upcomingIslamicEvents(date, place.timeZone).slice(0, 5) : [], [calendarOpen, date, place.timeZone]);
  const hijri = formatHijri(toHijri(date, place.timeZone));
  return <LocalizedTree language={useMobileLanguage()}><section className="worship-tools" aria-label="Worship tools">
    <details onToggle={(event) => setQiblaOpen(event.currentTarget.open)}><summary><Navigation size={19}/><span>Qibla direction</span><ChevronDown size={17}/></summary><p>From {place.label}: <strong>{Math.round(bearing)}° {compassPoint(bearing)}</strong> from true north.</p><p className="footnote">The bearing is calculated for the location shown above. Verify the direction independently.</p>{qiblaOpen && <Compass bearing={bearing}/>}</details>
    <details onToggle={(event) => setCalendarOpen(event.currentTarget.open)}><summary><CalendarDays size={19}/><span>Hijri calendar</span><ChevronDown size={17}/></summary><p>{hijri}</p><p className="footnote">Calculated dates are estimates and can differ from local moon sightings.</p>{events.map((event) => <div className="calendar-event" key={event.id}><strong>{event.title}</strong><small>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: place.timeZone }).format(event.date)}</small></div>)}</details>
    <Hisn/>
    <Reminders reminders={reminders}/>
    <details><summary><BookOpen size={19}/><span>Prayer guide</span><ChevronDown size={17}/></summary><ChoiceField label="Hanafi guide" value={guide.id} options={prayerGuides.map((item) => ({ value: item.id, label: `${item.prayer} ${item.label} · ${item.count} rak'ah` }))} onChange={setGuideId}/><label className="follow-imam"><input type="checkbox" checked={following} onChange={(event) => setFollowing(event.target.checked)}/> Following an imam</label><p className="footnote">For learning; verify with a qualified teacher.</p>{buildRakahs(guide, following).map((rakah) => <details className="guide-unit" key={rakah.number}><summary>{rakah.title}</summary><p>{rakah.summary}</p>{rakah.steps.map((step, index) => <article className="guide-step" key={`${step.name}-${index}`}><strong>{index + 1}. {step.title}</strong>{step.arabic && <p className="arabic" lang="ar" dir="rtl">{step.arabic}</p>}{step.transliteration && <p>{step.transliteration}</p>}{step.meaning && <p>{step.meaning}</p>}<p>{step.instruction}</p>{step.note && <p className="footnote">{step.note}</p>}</article>)}</details>)}</details>
  </section></LocalizedTree>;
}
