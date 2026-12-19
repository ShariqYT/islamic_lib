"use client";
import { Toggle } from "@/app/ui/toggle";

import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";

import Link from "next/link";
import Image from "next/image";
import * as Accordion from "@radix-ui/react-accordion";
import { useCallback, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, CheckCircle2, Layers, Play, Square } from "lucide-react";
import { QuranReciterSelect, useQuranReciter } from "@/app/ui/quran-reciter-select";
import type { QuranReciterId } from "@/lib/quran/reciters";
import { useHydrated } from "@/app/ui/use-hydrated";
import { prayerClips, prayerTour, type TourStep } from "@/lib/worship/prayer-audio";
import { PrayerTour, type PrayerTourHandle } from "./prayer-tour";
import { buildRakahs, guideHref, prayerGuides, type PrayerGuideDefinition, type RakahStep } from "@/lib/worship/prayer-guides";
import { guidePostures } from "@/lib/worship/prayer-illustrations";

function Movement({ step, position, id, active, onPlay, onStop, reciter }: { step: RakahStep; position: number; id: string; active: boolean; onPlay: () => void; onStop: () => void; reciter: QuranReciterId }) {
  const clips = prayerClips(step.audioName, step.key, reciter);
  const postures = guidePostures[step.name] ?? [];
  return <article className="rakah-movement" id={`movement-${id}`} data-current={active || undefined}>
    <div className="rakah-movement-images">{postures.map((posture) => <figure className="rakah-movement-image" key={posture.label}><Image src={`/worship/prayer-guide/${posture.image}`} width={480} height={480} sizes="(max-width:600px) 125px, 150px" alt={posture.alt} /><figcaption><b>{posture.label}</b>{posture.detail && <span>{posture.detail}</span>}</figcaption></figure>)}</div>
    <div className="rakah-movement-body"><span className="worship-eyebrow">{String(position).padStart(2, "0")} / {step.name}{active ? " · Current audio step" : ""}</span><h3>{step.title}</h3><p>{step.instruction}</p>
      <div className="rakah-step-audio">{clips.length > 0 ? <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" aria-label={`Play step: ${step.title}`} onClick={onPlay}><Play size={15} /> Play step audio</button> : <span className="worship-muted">{step.arabic ? "Matching recording not yet available · read the recitation below" : "Silent follower step · no recitation audio"}</span>}{active && <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={onStop}><Square size={14} /> Stop audio</button>}</div>
      {clips[0] && <p className="rakah-step-note">{clips[0].source}{clips.some((clip) => clip.note) && ` · ${clips.find((clip) => clip.note)?.note}`}</p>}
      {step.arabic && <Disclosure className="rakah-recitation"><DisclosureTrigger><BookOpen size={15} /> Recitation & meaning <ChevronDown size={15} /></DisclosureTrigger><DisclosureContent forceMount><div><p className="worship-arabic" lang="ar" dir="rtl">{step.arabic}</p><h4>Transliteration</h4><p className="worship-transliteration">{step.transliteration}</p><h4>Meaning</h4><p>{step.meaning}</p></div></DisclosureContent></Disclosure>}
      <p className="rakah-step-note">{step.note}{step.key === "final-dua" && " Audio plays the complete verse, including its introductory words; the supplication shown above begins after them."}</p>
    </div>
  </article>;
}
export function RakahGuide({ guide }: { guide: PrayerGuideDefinition }) {
  const hydrated = useHydrated();
  const [reciter, setReciter] = useQuranReciter();
  const [follower, setFollower] = useState(guide.congregationOnly);
  const [open, setOpen] = useState<string[]>(["1"]);
  const rakahs = useMemo(() => buildRakahs(guide, follower), [guide, follower]);
  const sequence = useMemo(() => prayerTour(rakahs, guide.id, reciter), [rakahs, guide.id, reciter]);
  const tour = useRef<PrayerTourHandle>(null);
  const [activeStep, setActiveStep] = useState<string | null>(null);
  const highlight = useCallback((step: TourStep | null) => {
    setActiveStep(step?.id || null);
    if (step) setOpen((values) => values.includes(String(step.rakah)) ? values : [...values, String(step.rakah)]);
  }, []);
  const alternatives = prayerGuides.filter((item) => item.prayerSlug === guide.prayerSlug && item.id !== guide.id);
  return <main className="worship-page rakah-guide" data-hydrated={hydrated} lang="en" dir="ltr">
    <Link href="/prayer-guide#choose-prayer" className="worship-back"><ArrowLeft size={15} /> All prayer guides</Link>
    <header className="worship-hero rakah-hero"><span className="worship-eyebrow">Hanafi Sunni · {guide.label}</span><h1 data-motion="split">{guide.prayer}<br /><em>{guide.count} rak‘ahs, step by step.</em></h1><p>{guide.time}</p><div className="rakah-guide-badges"><span className="ui-badge"><Layers size={13} /> {rakahs.length} detailed sections</span><span className="ui-badge">{guide.pairs ? "Salam after every pair" : "One connected prayer"}</span></div></header>
    <div className="worship-note">{guide.note}</div>
    <nav className="rakah-quick-nav" aria-label="Jump to a rak‘ah">
      <span><Layers size={16} aria-hidden="true" /> Jump to a rak‘ah</span>
      <div>{rakahs.map((rakah) => <button type="button" key={rakah.number} onClick={() => { setOpen((values) => values.includes(String(rakah.number)) ? values : [...values, String(rakah.number)]); document.getElementById(`${guide.id}-rakah-next-${rakah.number - 1}`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); document.getElementById(`${guide.id}-rakah-next-${rakah.number - 1}`)?.focus({ preventScroll: true }); }} aria-label={`Jump to rak‘ah ${rakah.number}`}>{rakah.number}</button>)}</div>
    </nav>
    <section aria-labelledby="rakah-guide-title">
      <div className="worship-section-title"><div><span className="worship-eyebrow">Your complete prayer sequence</span><h2 id="rakah-guide-title">One rak‘ah at a time.</h2></div><button className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => setOpen(open.length === rakahs.length ? [] : rakahs.map((rakah) => String(rakah.number)))}>{open.length === rakahs.length ? "Collapse all" : "Expand all rak‘ahs"}</button></div>
      {guide.congregationOnly ? <p className="worship-note">Jumu’ah Fard is offered in congregation after the khutbah. This guide shows a follower’s actions, not a standalone Friday prayer.</p> : guide.kind === "Fard" && <div className="rakah-mode" aria-label="Prayer mode">{[false, true].map((value) => <Toggle type="button" key={String(value)} pressed={follower === value} onClick={() => { setFollower(value); setOpen(["1"]); setActiveStep(null); }}>{value ? "Following an imam" : "Praying alone"}</Toggle>)}</div>}
      <p className="worship-muted">Open each numbered section for its movements, images and recitations. Read at your own pace, or start the optional audio learning tour. {guide.pairs ? "Each pair begins a new prayer." : "Do not repeat the opening takbir in later units."}</p>
      <QuranReciterSelect value={reciter} onChange={(value) => { tour.current?.stop(); setReciter(value); }} />
      <p className="worship-muted">This reciter applies to Al-Fatihah, Al-Ikhlas and the final Qur’anic dua, and is shared with the Qur’an reader. Other phrases use the separately credited HisnMuslim recordings. Changing reciter stops playback; press Play when ready.</p>
      <PrayerTour key={`${guide.id}-${follower}-${reciter}`} ref={tour} steps={sequence} onStep={highlight} />
      <Accordion.Root type="multiple" value={open} onValueChange={setOpen} className="rakah-sections" key={String(follower)}>{rakahs.map((rakah) => <Accordion.Item className="rakah-section" value={String(rakah.number)} key={rakah.number}>
        <Accordion.Header className="rakah-section-header"><Accordion.Trigger id={`${guide.id}-rakah-next-${rakah.number - 1}`} className="rakah-section-trigger"><span className="rakah-number">{String(rakah.number).padStart(2, "0")}</span><span className="rakah-heading-copy"><strong>{rakah.title}</strong><span>{rakah.summary}</span></span><span className="rakah-ending">{rakah.ending === "salam" ? "Salam" : rakah.ending === "tashahhud" ? "Middle sitting" : "Continue"}</span><ChevronDown className="rakah-chevron" size={19} /></Accordion.Trigger></Accordion.Header>
        <Accordion.Content className="rakah-section-content"><div className="rakah-section-inner">{rakah.steps.map((step, i) => <Movement key={step.key} reciter={reciter} step={step} position={i + 1} id={`${guide.id}-${rakah.number}-${step.key}`} active={activeStep === `${guide.id}-${rakah.number}-${step.key}`} onPlay={() => tour.current?.playStep(`${guide.id}-${rakah.number}-${step.key}`)} onStop={() => tour.current?.stop()} />)}<div className="rakah-complete"><CheckCircle2 size={18} /><span>{rakah.summary}</span>{rakah.number < rakahs.length && <button className="ui-btn ui-btn-sm" onClick={() => { setOpen([String(rakah.number + 1)]); document.getElementById(`${guide.id}-rakah-next-${rakah.number}`)?.focus(); }}>Open rak‘ah {rakah.number + 1} <ArrowRight size={14} /></button>}</div></div></Accordion.Content>
      </Accordion.Item>)}</Accordion.Root>
    </section>
    <aside className="worship-note">These male-posture illustrations are learning cues, not exact demonstrations. The finger close-ups do not show the thumb and middle-finger circle; other hand and foot details may be obscured. The written instructions take precedence. Learn pronunciation and your personal circumstances with a qualified Hanafi teacher. <Link href="/prayer-guide#learning-notes">Read the guide’s sources and scope</Link>. This guide assumes starting the prayer from its beginning. Illustrations adapted from <a href="https://github.com/BernardoDeveloper/salah-imagens">BernardoDeveloper’s CC0 set</a>; finger close-ups are AI-generated.</aside>
    {alternatives.length > 0 && <section className="rakah-other-guides"><h2>More {guide.prayer} guides</h2><div className="worship-filters">{alternatives.map((item) => <Link className="ui-btn ui-btn-secondary" href={guideHref(item)} key={item.id}>{item.count} rak‘ahs · {item.label} <ArrowRight size={14} /></Link>)}</div></section>}
  </main>;
}
