"use client";

import { ExternalLink as UiExternalLink } from "lucide-react";

import { ChevronDown } from "lucide-react";
import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";

import { useEffect, useState } from "react";
import chapters from "@/lib/worship/hisn-index.json";
import { safeHisnAudio, type HisnEntry } from "@/lib/worship/hisn";
import { LearningAudio } from "@/app/ui/learning-audio";
function Chapter({ id }: { id: number }) {
  const [entries, setEntries] = useState<HisnEntry[]>([]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/worship/hisn/${id}`, { signal: abort.signal }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to load chapter.");
      setEntries(body.entries);
    }).catch((reason) => { if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : "Unable to load chapter."); });
    return () => abort.abort();
  }, [id, attempt]);
  async function copy(entry: HisnEntry) {
    try { await navigator.clipboard.writeText(`${entry.ARABIC_TEXT}\n${entry.TRANSLATED_TEXT}\nHisn al-Muslim · chapter ${id}, entry ${entry.ID}`); setNotice("Copied supplication."); } catch { setNotice("Copy unavailable. Select the text to copy it manually."); }
  }
  return <div className="hisn-entries"><p className="worship-muted">Live text & recordings: <a href={`https://www.hisnmuslim.com/api/en/${id}.json`} target="_blank" rel="noreferrer">HisnMuslim.com <UiExternalLink size={14} aria-hidden="true" /></a>. Original wording and transliteration are supplied by the provider; this general collection is not a Hanafi prayer manual.</p>{error ? <div role="alert"><p>{error}</p><button className="worship-control" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Retry</button></div> : !entries.length ? <p role="status">Loading chapter from the source…</p> : entries.map((entry) => {
    const url = safeHisnAudio(entry.AUDIO);
    return <article className="worship-card" key={entry.ID}><span className="worship-eyebrow">Hisn al-Muslim · entry {entry.ID} · repetitions: {entry.REPEAT}</span><p className="worship-arabic" lang="ar" dir="rtl">{entry.ARABIC_TEXT}</p>{entry.LANGUAGE_ARABIC_TRANSLATED_TEXT && <p className="worship-transliteration">{entry.LANGUAGE_ARABIC_TRANSLATED_TEXT}</p>}<p>{entry.TRANSLATED_TEXT || "Translation not supplied by this source."}</p>{url && <LearningAudio clips={[{ label: `Entry ${entry.ID}`, url }]} />}<button className="worship-control" onClick={() => void copy(entry)}>Copy dua</button><p className="worship-muted">Entry numbering is the provider’s collection reference, not a hadith grading. Consult the referenced edition and a qualified teacher for authenticity and practice.</p></article>;
  })}<p role="status">{notice}</p></div>;
}
export function HisnLibrary() {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const filtered = chapters.filter((chapter) => `${chapter.id} ${chapter.title}`.toLowerCase().includes(query.toLowerCase().trim()));
  return <section className="hisn-library"><div className="worship-section-title"><div><span className="worship-eyebrow">Fortress of the Muslim</span><h2>Hisn al-Muslim · {chapters.length} chapters</h2></div><label className="worship-search"><input type="search" aria-label="Search Hisn al-Muslim chapters" placeholder="Search morning, travel, prayer…" value={query} onChange={(event) => setQuery(event.target.value)} /></label></div><p className="worship-muted">Browse the complete 132-chapter index from HisnMuslim.com. Open a chapter to load its Arabic, available English translation, transliteration and recorded audio. Requires an internet connection. Chapter-title search does not search text in unopened chapters.</p>
    <p className="hisn-results" role="status">{filtered.length} {filtered.length === 1 ? "chapter" : "chapters"} found</p>
    <div className="hisn-chapters">{filtered.map((chapter) => <Disclosure key={chapter.id} open={active === chapter.id} onOpenChange={(open) => setActive(open ? chapter.id : null)}><DisclosureTrigger><span>{String(chapter.id).padStart(3, "0")}</span>{chapter.title}<ChevronDown className="hisn-chevron" size={18} aria-hidden="true" /></DisclosureTrigger><DisclosureContent forceMount>{active === chapter.id && <Chapter key={chapter.id} id={chapter.id} />}</DisclosureContent></Disclosure>)}</div>{!filtered.length && <p>No chapters match. Try a different keyword.</p>}
  </section>;
}
