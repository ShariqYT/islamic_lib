import { RecitationText } from './recitation-text';
import { PrayerIllustrations } from './prayer-illustrations';
import { ChoiceField } from './choice-field';
import { useMemo, useState } from 'react';
import { Hisn } from './hisn';
import { Compass } from './compass';
import { BookOpen, CalendarDays, ChevronDown, Navigation, MapPin, Clock3, Users } from 'lucide-react';
import { Reminders, useReminders } from './reminders';
import { buildRakahs, compassPoint, formatHijri, prayerGuides, qiblaDirection, toHijri, upcomingIslamicEvents, type PrayerPlace } from '../../desktop/src/services/worship';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

export function WorshipTools({ place, date, reminders }: { place: PrayerPlace; date: Date; reminders: ReturnType<typeof useReminders> }) {
  const [guideId, setGuideId] = useState(prayerGuides[0]!.id);
  const [following, setFollowing] = useState(false);
  const [showIllustrations, setShowIllustrations] = useState(true);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [qiblaOpen, setQiblaOpen] = useState(false);
  const guide = prayerGuides.find((item) => item.id === guideId) ?? prayerGuides[0]!;
  const bearing = qiblaDirection(place.latitude, place.longitude);
  const events = useMemo(() => calendarOpen ? upcomingIslamicEvents(date, place.timeZone).slice(0, 5) : [], [calendarOpen, date, place.timeZone]);
  const hijri = formatHijri(toHijri(date, place.timeZone));
  const rakahs = useMemo(() => buildRakahs(guide, following), [guide, following]);
  const gregorian = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: place.timeZone }).format(date);
  return <LocalizedTree language={useMobileLanguage()}><section className="worship-tools" aria-label="Worship tools">
    <details onToggle={(event) => setQiblaOpen(event.currentTarget.open)}><summary><Navigation size={19}/><span>Qibla direction</span><ChevronDown size={17}/></summary><div className="qibla-location"><MapPin size={17}/><div><span>YOUR LOCATION</span><strong>{place.label}</strong></div><b>{Math.round(bearing)}° {compassPoint(bearing)}</b></div>{qiblaOpen && <Compass bearing={bearing}/>}</details>
    <details onToggle={(event) => setCalendarOpen(event.currentTarget.open)}><summary><CalendarDays size={19}/><span>Hijri calendar</span><ChevronDown size={17}/></summary><div className="hijri-today"><div><p className="eyebrow">TODAY IN THE HIJRI CALENDAR</p><h3>{hijri}</h3><p>{gregorian}</p></div><CalendarDays size={25}/></div><p className="hijri-disclaimer">Dates are estimates and can differ from local moon sightings.</p><div className="calendar-list-heading"><span>UPCOMING DATES</span><Clock3 size={15}/></div>{events.map((event) => <div className="calendar-event" key={event.id}><span className="calendar-date"><b>{new Intl.DateTimeFormat(undefined, { day: 'numeric', timeZone: place.timeZone }).format(event.date)}</b><small>{new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: place.timeZone }).format(event.date)}</small></span><strong>{event.title}</strong><time dateTime={event.date.toISOString()}>{new Intl.DateTimeFormat(undefined, { year: 'numeric', timeZone: place.timeZone }).format(event.date)}</time></div>)}</details>
    <Hisn/>
    <Reminders reminders={reminders}/>
    <details className="prayer-guide-tool"><summary><BookOpen size={19}/><span>Prayer guide</span><ChevronDown size={17}/></summary><div className="tool-intro"><p className="eyebrow">LEARN AT YOUR PACE</p><h3>Step-by-step Salah</h3><p>Choose a prayer to see each rak’ah and its steps.</p></div><ChoiceField label="Hanafi guide" value={guide.id} options={prayerGuides.map((item) => ({ value: item.id, group: item.prayer, label: `${item.label} · ${item.count} rak'ah`, displayLabel: `${item.prayer} ${item.label} · ${item.count} rak'ah` }))} onChange={setGuideId}/><label className="follow-imam"><Users size={18}/><span><strong>Following an imam</strong><small>Adjust the guide for congregational prayer</small></span><input type="checkbox" checked={following} onChange={(event) => setFollowing(event.target.checked)}/></label><div className="mobile-guide-illustration-options"><span>Posture cues are illustrative; details may be obscured.</span><button type="button" onClick={() => setShowIllustrations((visible) => !visible)}>{showIllustrations ? "Hide illustrations" : "Show illustrations"}</button></div><div className="guide-list-heading"><span>YOUR PRAYER</span><b>{rakahs.length} rak’ah</b></div>{rakahs.map((rakah) => <details className="guide-unit" key={`${guide.id}-${rakah.number}`}><summary><span className="guide-number">{rakah.number}</span><span className="guide-unit-title"><strong>{rakah.title}</strong><small>{rakah.steps.length} steps</small></span><ChevronDown size={17}/></summary><p className="guide-summary">{rakah.summary}</p>{rakah.steps.map((step, index) => <article className="guide-step" key={`${step.name}-${index}`}><strong><span className="guide-step-number">{index + 1}</span>{step.title}</strong>{showIllustrations && <PrayerIllustrations stepName={step.name}/>} {(step.arabic || step.transliteration || step.meaning) && <RecitationText arabic={step.arabic} roman={step.transliteration} english={step.meaning}/>}<p>{step.instruction}</p>{step.note && <p className="footnote">{step.note}</p>}</article>)}</details>)}<p className="guide-disclaimer">Male posture illustrations are learning cues, not exact demonstrations. Follow the written guidance and consult a qualified teacher. Illustrations adapted from BernardoDeveloper’s CC0 set; finger close-ups are AI-generated.</p></details>
  </section></LocalizedTree>;
}
