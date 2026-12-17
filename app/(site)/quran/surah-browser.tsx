"use client";
import { Toggle } from "@/app/ui/toggle";


import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { BookOpen, Search, X } from "lucide-react";
import type { SurahSummary } from "@/lib/quran/data";
import { useQuranLastRead } from "@/app/(site)/quran/quran-storage";

type Filter = "all" | "meccan" | "medinan";

function normalize(value: string) {
  // Ignore accents, Arabic vowel marks, apostrophes, hyphens and spaces: "al kahf" finds "Al-Kahf".
  return value.normalize("NFD").replace(/[\u0300-\u036f\u064b-\u065f\u0670\u06d6-\u06ed'’ʿʾ\s-]/g, "").toLocaleLowerCase();
}

export function SurahBrowser({ surahs }: { surahs: SurahSummary[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const deferredQuery = useDeferredValue(query);
  const lastRead = useQuranLastRead();
  const needle = normalize(deferredQuery);
  const visible = surahs.filter((surah) => {
    if (filter !== "all" && surah.type !== filter) return false;
    if (!needle) return true;
    return String(surah.id) === needle
      || normalize(surah.transliteration).includes(needle)
      || normalize(surah.translation).includes(needle)
      || normalize(surah.name).includes(needle);
  });
  const counts = { all: surahs.length, meccan: surahs.filter((surah) => surah.type === "meccan").length, medinan: surahs.filter((surah) => surah.type === "medinan").length };

  return (
    <section className="surah-browser" aria-labelledby="surah-browser-title">
      <header className="surah-browser-head">
        <div>
          <p className="quran-kicker">All 114 surahs</p>
          <h2 id="surah-browser-title">Choose a surah</h2>
        </div>
        <div className="surah-browser-tools">
          <label className="surah-search">
            <Search size={16} aria-hidden="true" />
            <span className="visually-hidden">Search surahs</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, meaning or number" maxLength={60} />
            {query ? <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} aria-hidden="true" /></button> : null}
          </label>
          <div className="ui-tabs-list" role="group" aria-label="Revelation">
            {(["all", "meccan", "medinan"] as const).map((key) => (
              <Toggle key={key} type="button" className="ui-tab" pressed={filter === key} onClick={() => setFilter(key)}>
                {key === "all" ? "All" : key === "meccan" ? "Meccan" : "Medinan"}<span className="ui-tab-count">{counts[key]}</span>
              </Toggle>
            ))}
          </div>
        </div>
      </header>
      {visible.length ? (
        <ol className="surah-grid" aria-label="Surahs">
          {visible.map((surah) => (
            <li key={surah.id}>
              <Link className="surah-card" href={`/quran/${surah.id}`} aria-label={`Surah ${surah.id}, ${surah.transliteration}: ${surah.translation}, ${surah.totalVerses} verses`}>
                <span className="surah-number" aria-hidden="true"><span>{surah.id}</span></span>
                <span className="surah-card-copy">
                  <strong>{surah.transliteration}</strong>
                  <small>{surah.translation}</small>
                  <small className="surah-card-meta">{surah.totalVerses} verses · {surah.type === "meccan" ? "Meccan" : "Medinan"}</small>
                </span>
                <span className="surah-card-arabic quran-text" lang="ar" dir="rtl">{surah.name}</span>
                {lastRead?.surah === surah.id ? <span className="surah-card-reading"><BookOpen size={11} aria-hidden="true" /> Verse {lastRead.verse}</span> : null}
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <div className="ui-empty">
          <span className="ui-empty-icon"><Search size={24} aria-hidden="true" /></span>
          <h3>No surah matches “{query}”.</h3>
          <p>Try a surah number from 1 to 114, a transliterated name such as “Yasin”, or a meaning such as “Mercy”.</p>
          <button className="ui-btn ui-btn-secondary" type="button" onClick={() => { setQuery(""); setFilter("all"); }}>Show all surahs</button>
        </div>
      )}
    </section>
  );
}
