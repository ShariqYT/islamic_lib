"use client";

import { ArrowUpRight as UiArrowUpRight } from "lucide-react";

import { Toggle } from "@/app/ui/toggle";

import Link from "next/link";
import { useHydrated } from "@/app/ui/use-hydrated";
import { HisnLibrary } from "./hisn-library";
import { useEffect, useState } from "react";
import { Bookmark, Check, Copy, Search, BookOpenText as ContextIcon, ArrowUpRight } from "lucide-react";
import { dailyDua, duas, type Dua } from "@/lib/worship/duas";

export function DuaLibrary({ initialDate }: { initialDate: string }) {
  const hydrated = useHydrated();
  const [collection, setCollection] = useState("quran");
  const [limit, setLimit] = useState(12);
  const [date, setDate] = useState(initialDate);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [saved, setSaved] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    function updateDay() {
      const now = new Date();
      setDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
    }
    const hydration = window.setTimeout(() => {
      updateDay();
      try { const stored: unknown = JSON.parse(localStorage.getItem("il-dua-bookmarks") || "[]"); if (Array.isArray(stored)) setSaved(stored.filter((id): id is string => typeof id === "string")); } catch { /* Storage is optional. */ }
    }, 0);
    const timer = window.setInterval(updateDay, 60_000);
    return () => { window.clearInterval(timer); window.clearTimeout(hydration); };
  }, []);
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter((value) => value !== id) : [...saved, id];
    setSaved(next);
    try { localStorage.setItem("il-dua-bookmarks", JSON.stringify(next)); setNotice("Bookmarks updated on this device."); } catch { setNotice("Saved for this visit only; device storage is unavailable."); }
  }
  async function copy(dua: Dua) {
    try { await navigator.clipboard.writeText(`${dua.arabic}\n${dua.transliteration}\n${dua.meaning}\n${dua.source}`); setNotice(`Copied: ${dua.title}`); } catch { setNotice("Copy is unavailable. You can select and copy the text manually."); }
  }
  function card(dua: Dua, featured = false) {
    return <article className={`worship-card dua-card${featured ? " dua-featured" : ""}`} key={dua.id}>
      <div className="worship-eyebrow">{featured ? <><ContextIcon size={16} /> Dua of the day · {date}</> : dua.category}</div>
      <h2>{dua.title}</h2><p className="worship-arabic quran-text" lang="ar" dir="rtl">{dua.arabic}</p>
      <p className="worship-transliteration">{dua.transliteration}</p><p className="dua-meaning">{dua.meaning}</p><p className="worship-muted">{dua.note}</p>
      <div className="dua-card-footer"><Link href={dua.href}>{dua.source} <ArrowUpRight size={14} /></Link><div><button type="button" aria-label={`Copy ${dua.title}`} onClick={() => void copy(dua)}><Copy size={17} /></button><Toggle type="button" aria-label={`Bookmark ${dua.title}`} pressed={saved.includes(dua.id)} onClick={() => toggle(dua.id)}>{saved.includes(dua.id) ? <Check size={17} /> : <Bookmark size={17} />}</Toggle></div></div>
    </article>;
  }
  const filtered = duas.filter((dua) => (category === "All" || category === "Saved" && saved.includes(dua.id) || category === dua.category) && `${dua.title} ${dua.arabic} ${dua.meaning} ${dua.transliteration} ${dua.source}`.toLowerCase().includes(query.toLowerCase().trim()));
  return <main data-hydrated={hydrated} className="page-width worship-page" lang="en" dir="ltr">
    <header className="worship-hero"><span className="worship-eyebrow">A moment to reconnect</span><h1 data-motion="split">Small words.<br /><em>Boundless mercy.</em></h1><p>Bring your gratitude, hopes and worries. Discover prayers from the Qur’an, and carry a little reflection into every day.</p><nav className="worship-links"><Link href="/prayer-guide">Explore the prayer guide <UiArrowUpRight size={15} aria-hidden="true" /></Link><Link href="/reminders">Prayer times & reminders <UiArrowUpRight size={15} aria-hidden="true" /></Link></nav></header>
    <nav className="dua-shortcuts" aria-label="Dua page sections"><a href="#dua-daily">Today’s reflection <ArrowUpRight size={14} /></a><a href="#dua-collection">Browse collections <ArrowUpRight size={14} /></a><Link href="/reminders#dhikr">Dhikr counter <ArrowUpRight size={14} /></Link></nav>
    <div id="dua-daily" className="dua-daily-section">{card(dailyDua(date), true)}</div>
    <div id="dua-collection" className="worship-filters" aria-label="Choose dua collection"><Toggle pressed={collection === "quran"} onClick={() => setCollection("quran")}>Qur’anic collection · {duas.length}</Toggle><Toggle pressed={collection === "hisn"} onClick={() => setCollection("hisn")}>Hisn al-Muslim · 132 chapters</Toggle></div>
    {collection === "hisn" ? <HisnLibrary /> : <section className="dua-library" aria-labelledby="dua-library-title"><div className="worship-section-title"><div><span className="worship-eyebrow">Words for every season</span><h2 id="dua-library-title">Qur’anic supplications</h2></div><label className="worship-search"><Search size={18} /><input type="search" aria-label="Search duas" placeholder="Search by meaning or reference…" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(12); }} /></label></div>
      <div className="worship-filters" aria-label="Filter duas">{["All", "Everyday", "Faith", "Family", "Learning", "Forgiveness", "Saved"].map((item) => <Toggle type="button" key={item} pressed={category === item} onClick={() => { setCategory(item); setLimit(12); }}>{item}</Toggle>)}</div>
      <p role="status" className="worship-muted">{notice || `${filtered.length} duas · Bookmarks stay on this device`}</p>
      <div className="dua-grid">{filtered.slice(0, limit).map((dua) => card(dua))}</div>{!filtered.length && <div className="worship-card">No duas found. Try another search or bookmark a dua to see it under Saved.</div>}
      {filtered.length > limit && <button className="worship-control" onClick={() => setLimit((value) => value + 12)}>Show more duas ({filtered.length - limit} remaining)</button>}
    </section>}<aside className="worship-note">This local collection contains 40 selected Qur’anic supplications and affirmations, not every possible dua. Hisn al-Muslim is available separately through its complete source index. Translations are concise renderings of the meaning; transliteration is a learning aid, not a replacement for Arabic recitation. Daily selection is a reading prompt, not a prescribed daily practice or a promise of a particular reward.</aside>
  </main>;
}
