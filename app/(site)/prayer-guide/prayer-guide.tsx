"use client";

import { ArrowUpRight as UiArrowUpRight, ExternalLink as UiExternalLink } from "lucide-react";

import { Toggle } from "@/app/ui/toggle";

import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookOpen, Sunrise, Moon, Compass, Heart, ChevronDown, BookOpen as ContextIcon } from "lucide-react";
import { useHydrated } from "@/app/ui/use-hydrated";
import { CheckboxField } from "@/app/ui/checkbox";
import { hanafiPrayers, voluntaryPrayers, hanafiSources } from "@/lib/worship/hanafi";
import { prayerGuides, guideHref } from "@/lib/worship/prayer-guides";

const preparations = ["Wudu, and ghusl when required", "Clean body, clothing and place", "Appropriate covering for prayer", "Prayer time has entered; face the qibla", "Intention in the heart"];
export function PrayerGuide() {
  const hydrated = useHydrated();
  const [selected, setSelected] = useState("Asr");
  const [prepared, setPrepared] = useState<string[]>([]);
  const daily = hanafiPrayers.find((prayer) => prayer.name === selected);
  const voluntary = voluntaryPrayers.find((prayer) => prayer.name === selected);
  const guides = prayerGuides.filter((guide) => guide.prayer === selected);
  const total = daily?.units.reduce((sum, unit) => sum + unit.count, 0);
  return <main data-hydrated={hydrated} className="worship-page prayer-index" lang="en" dir="ltr">
    <header className="worship-hero prayer-hero">
      <div><span className="worship-eyebrow"><BookOpen size={14} /> Hanafi Sunni · Salah & Namaz</span><h1 data-motion="split">A guide for every<br /><em>moment of prayer.</em></h1><p>Learn Hanafi Sunni salah step by step: choose a prayer to see its separate rak‘ahs, movements and recitations. This introductory guide is not a fatwa; ask a qualified teacher about your circumstances.</p><nav className="worship-links"><a className="ui-btn" href="#choose-prayer">Choose a prayer <ArrowRight size={15} /></a><Link className="ui-btn ui-btn-ghost" href="/dua">Explore duas</Link></nav></div>
      <div className="prayer-hero-art" data-motion="reveal"><Image src="/worship/prayer-guide/qiyam-retry.png" alt="Illustration of a man standing with folded hands" width={480} height={480} sizes="(max-width:768px) 160px, 260px" priority /><span>Intention. Understanding. Presence.</span></div>
    </header>
    <section id="choose-prayer" className="prayer-picker" aria-labelledby="prayer-picker-title">
      <div className="worship-section-title"><div><span className="worship-eyebrow">01 / Find your guide</span><h2 id="prayer-picker-title">Which prayer are you learning?</h2></div><Link href="/reminders#prayer-times" className="worship-text-link">Prayer times & qibla <UiArrowUpRight size={15} aria-hidden="true" /></Link></div>
      <div className="prayer-choices" aria-label="Choose a daily prayer">{hanafiPrayers.map((prayer) => <Toggle type="button" key={prayer.name} pressed={selected === prayer.name} onClick={() => setSelected(prayer.name)}><Sunrise size={18} /><strong>{prayer.name}</strong><span>{prayer.units.find((unit) => unit.kind === "Fard")?.count} Fard rak‘ahs</span></Toggle>)}</div>
      <div className="prayer-voluntary-choices" aria-label="Choose a voluntary prayer"><span><Moon size={14} /> Voluntary prayers</span>{voluntaryPrayers.map((prayer) => <Toggle type="button" key={prayer.name} pressed={selected === prayer.name} onClick={() => setSelected(prayer.name)}>{prayer.name}</Toggle>)}</div>
      <div className="prayer-selection" key={selected}>
        <div className="prayer-selection-heading"><div><span className="worship-eyebrow">{daily?.time || voluntary?.time}</span><h3>{selected}</h3></div><span className="ui-badge">{total ? `${total} units including optional prayers` : "Voluntary · offered in pairs"}</span></div>
        <p className="worship-muted">{daily?.note || voluntary?.note}</p>
        <div className="prayer-blocks">{guides.map((guide, i) => <Link className="prayer-block-card" key={guide.id} href={guideHref(guide)}><span className="prayer-block-count">{guide.count}<small>rak‘ahs</small></span><div><span className="worship-eyebrow">{daily ? `Block ${i + 1}` : "Choose a routine"}</span><h4>{guide.label}</h4><p>{guide.count} separate rak‘ah sections · images & recitations</p></div><ArrowRight size={18} /></Link>)}</div>
        <p className="worship-muted">{daily ? "Each block is a separate prayer. Select a block to see its complete guide; the optional total is not one continuous prayer." : "Each two-unit pair has its own opening and final salam. Choose a routine; other permitted totals may be learned with a teacher."}</p>
      </div>
    </section>
    <section className="worship-card prayer-preparation" aria-labelledby="prepare-title" data-motion="reveal"><div><span className="worship-eyebrow">02 / Prepare with care</span><h2 id="prepare-title">A peaceful beginning.</h2><p className="worship-muted">A simple personal checklist. This is a learning aid, not a score or a record of your worship.</p><Link className="worship-text-link" href="/reminders#qibla">Find your qibla <UiArrowUpRight size={15} aria-hidden="true" /></Link></div><div className="prayer-checklist">{preparations.map((item) => <CheckboxField key={item} checked={prepared.includes(item)} onCheckedChange={(checked) => setPrepared((values) => checked ? [...values, item] : values.filter((value) => value !== item))}>{item}</CheckboxField>)}</div></section>
    <section className="worship-discover" aria-labelledby="worship-discover-title">
      <div className="worship-section-title"><div><span className="worship-eyebrow">03 / Continue your journey</span><h2 id="worship-discover-title">More ways to connect.</h2><p className="worship-muted">Explore the tools and collections already available across IslamicLib.</p></div></div>
      <div className="worship-discover-grid">
        <Link href="/dua" className="worship-discover-card"><span className="worship-discover-icon"><Heart size={20} /></span><span><strong>Dua & daily reflection</strong><small>Qur’anic supplications and Hisn al-Muslim.</small></span><ArrowRight size={18} /></Link>
        <Link href="/reminders" className="worship-discover-card"><span className="worship-discover-icon"><Compass size={20} /></span><span><strong>Reminders, times & qibla</strong><small>Prayer times, your compass and dhikr counter.</small></span><ArrowRight size={18} /></Link>
        <Link href="/ramadan" className="worship-discover-card"><span className="worship-discover-icon"><Moon size={20} /></span><span><strong>Ramadan companion</strong><small>Dates, fasting times and seasonal listening.</small></span><ArrowRight size={18} /></Link>
        <Link href="/quran" className="worship-discover-card"><span className="worship-discover-icon"><BookOpen size={20} /></span><span><strong>Read the Qur’an</strong><small>Continue reading and explore translations.</small></span><ArrowRight size={18} /></Link>
      </div>
    </section>
    <section id="learning-notes" className="worship-faq" aria-label="Learning notes"><div className="worship-section-title"><div><span className="worship-eyebrow">04 / Understand the essentials</span><h2>Learn with confidence.</h2></div><ContextIcon size={22} /></div>
      <Disclosure><DisclosureTrigger><span>What do Fard, Wajib, Sunnah and Nafl mean?</span><ChevronDown size={18} aria-hidden="true" /></DisclosureTrigger><DisclosureContent forceMount><p>Fard is obligatory. Wajib is necessary in Hanafi law, including Witr. Sunnah Mu’akkadah is emphasized Prophetic practice; Sunnah Ghayr Mu’akkadah is non-emphasized recommended practice. Nafl is voluntary. They are not interchangeable categories.</p></DisclosureContent></Disclosure>
      <Disclosure><DisclosureTrigger><span>How do I prepare with wudu?</span><ChevronDown size={18} aria-hidden="true" /></DisclosureTrigger><DisclosureContent forceMount><p>With intention, wash the face and arms including elbows, wipe the head, and wash the feet including ankles. The full taught method also includes washing the hands, rinsing the mouth and nose, and wiping the ears. See Qur’an 5:6; learn the detailed method, nullifiers and exceptions with a teacher.</p></DisclosureContent></Disclosure>
      <Disclosure><DisclosureTrigger><span>What if I cannot stand or prostrate?</span><ChevronDown size={18} aria-hidden="true" /></DisclosureTrigger><DisclosureContent forceMount><p>Pray according to your ability. Sahih al-Bukhari 1117 describes praying standing, sitting if unable, then on one’s side if unable. Do not force a posture that causes harm. Ask a qualified teacher for guidance for your circumstances.</p></DisclosureContent></Disclosure>
      <Disclosure><DisclosureTrigger><span>When should voluntary prayer be avoided?</span><ChevronDown size={18} aria-hidden="true" /></DisclosureTrigger><DisclosureContent forceMount><p>Avoid sunrise, solar zenith and sunset, and observe the Hanafi restrictions after Fajr and Asr. Use reliable local timings. During the Friday khutbah, listen rather than starting Tahiyyat al-Masjid in Hanafi practice.</p></DisclosureContent></Disclosure>
      <Disclosure><DisclosureTrigger><span>Sources, illustrations and scope</span><ChevronDown size={18} aria-hidden="true" /></DisclosureTrigger><DisclosureContent forceMount><p>This is introductory Hanafi Sunni guidance, not a fatwa. It describes ordinary complete prayers, not missed units, travel or every individual circumstance. AI illustrations show male posture examples, not authoritative anatomical demonstrations; written instructions take precedence. Hanafi teachers teach different posture details for women.</p><ul>{hanafiSources.map((source) => <li key={source.href}><a href={source.href} target="_blank" rel="noreferrer">{source.title} <UiExternalLink size={14} aria-hidden="true" /></a></li>)}</ul></DisclosureContent></Disclosure>
    </section>
  </main>;
}
