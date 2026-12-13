import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { ArrowLeft, ArrowRight, BookOpen, Compass, Headphones, Home, Library, MoonStar, Music2, Pause, Play, Plus, Search, Settings2, X } from 'lucide-react';
import surahs from '../../mobile-rn/src/assets/quran-surahs.json';
import { duas } from '../../desktop/src/data/duas';
import { getSurah, type Surah } from '../../desktop/src/services/quran';
import { computePrayerTimes, prayerPlaces, prayerNames, prayerLabels } from '../../desktop/src/services/worship';
import '@fontsource-variable/inter';
import './style.css';

type Page = 'home' | 'discover' | 'quran' | 'practice' | 'library';
type CatalogTrack = { id: string; slug: string; title: string; primaryArtist?: { name?: string }; artworkUrl?: string | null };
type CatalogResult = { items?: CatalogTrack[]; pages?: number };
type LocalTrack = { name: string; url: string };
const tabs: { id: Page; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Home', Icon: Home }, { id: 'discover', label: 'Discover', Icon: Compass },
  { id: 'quran', label: "Qur'an", Icon: BookOpen }, { id: 'practice', label: 'Practice', Icon: MoonStar },
  { id: 'library', label: 'Library', Icon: Library },
];

function App() {
  const [page, setPage] = useState<Page>('home');
  const [query, setQuery] = useState('');
  const [tracks, setTracks] = useState<CatalogTrack[]>([]);
  const [catalogError, setCatalogError] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [chapter, setChapter] = useState<Surah | null>(null);
  const [chapterError, setChapterError] = useState('');
  const [chapterLoading, setChapterLoading] = useState(false);
  const [local, setLocal] = useState<LocalTrack[]>([]);
  const [playing, setPlaying] = useState<LocalTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [city, setCity] = useState(prayerPlaces[0]!.id);
  const [prayerDate, setPrayerDate] = useState(() => new Date());
  const [duasOpen, setDuasOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [more, setMore] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const urls = useRef<string[]>([]);
  const catalogGeneration = useRef(0);
  const chapterGeneration = useRef(0);
  useEffect(() => () => { urls.current.forEach(URL.revokeObjectURL); }, []);

  async function loadCatalog(term = '') {
    const generation = ++catalogGeneration.current;
    setCatalogLoading(true); setCatalogError('');
    try {
      const result = isTauri()
        ? await invoke<CatalogResult>('catalog_search', { query: term, page: 1 })
        : await fetch(`https://islamiclib.vercel.app/api/catalog/tracks?q=${encodeURIComponent(term)}&page=1&limit=30`).then((r) => { if (!r.ok) throw Error('Catalog unavailable'); return r.json() as Promise<CatalogResult>; });
      if (generation === catalogGeneration.current) setTracks(Array.isArray(result.items) ? result.items : []);
    } catch { if (generation === catalogGeneration.current) { setTracks([]); setCatalogError('Could not load the catalog. Check your connection and try again.'); } }
    finally { if (generation === catalogGeneration.current) setCatalogLoading(false); }
  }
  async function openChapter(id: number) {
    const generation = ++chapterGeneration.current;
    setChapter(null); setChapterError(''); setChapterLoading(true);
    try { const value = await getSurah(id); if (generation === chapterGeneration.current) setChapter(value); }
    catch { if (generation === chapterGeneration.current) setChapterError('Unable to load this surah. Check your connection and try again.'); }
    finally { if (generation === chapterGeneration.current) setChapterLoading(false); }
  }
  useEffect(() => { if (page === 'discover') void loadCatalog(); }, [page]);
  const place = prayerPlaces.find((p) => p.id === city) ?? prayerPlaces[0]!;
  useEffect(() => {
    if (page !== 'practice') return;
    const refresh = () => { if (document.visibilityState === 'visible') setPrayerDate(new Date()); };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [page]);
  const prayerTimes = useMemo(() => computePrayerTimes({ ...place, date: prayerDate }), [place, prayerDate]);
  const filteredSurahs = surahs.filter((s) => `${s.transliteration} ${s.translation} ${s.id}`.toLowerCase().includes(query.toLowerCase()));
  function go(next: Page) { setPage(next); setQuery(''); setChapter(null); setChapterError(''); chapterGeneration.current++; setMore(false); }
  function importFiles(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files).filter((file) => file.type.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(file.name)).map((file) => ({ name: file.name, url: URL.createObjectURL(file) }));
    urls.current.push(...incoming.map((item) => item.url)); setLocal((old) => [...old, ...incoming]);
  }
  function play(track: LocalTrack) { setPlaying(track); }
  useEffect(() => { if (playing && audio.current) { audio.current.load(); void audio.current.play().catch(() => setIsPlaying(false)); } }, [playing]);
  return <div className="app">
    <header className="topbar"><button className="brand" onClick={() => go('home')} aria-label="IslamicLib home">Islamic<span>Lib</span></button><button className="icon-button" onClick={() => setMore(!more)} aria-label="About this app" aria-expanded={more}>{more ? <X/> : <Settings2/>}</button></header>
    {more && <aside className="notice"><strong>IslamicLib</strong><p>Listening, reading and daily practice in one place.</p><p>Local selections are available for this session. Online account and background playback are not available in this build.</p><button onClick={() => setMore(false)}>Close</button></aside>}
    <main key={page} className={`content${playing ? " has-player" : ""}`}>
      {page === 'home' && <>
        <section className="hero"><div className="hero-inner"><p className="eyebrow">ASSALAMU ALAIKUM</p><h1>Make room<br/>for <em>meaning.</em></h1><p>A quieter place for listening, reading and reflection.</p><button className="primary" onClick={() => go('discover')}>Explore the catalog <ArrowRight size={18}/></button></div><div className="hero-orbit" aria-hidden="true"/></section>
        <div className="section-head"><div><p className="eyebrow">YOUR SPACE</p><h2>Where to next?</h2></div></div>
        <div className="destinations">{tabs.slice(1).map(({ id, label, Icon }) => <button key={id} onClick={() => go(id)}><span className="destination-icon"><Icon size={21}/></span><span><strong>{label}</strong><small>{id === 'discover' ? 'Browse recordings' : id === 'quran' ? 'Read and reflect' : id === 'practice' ? 'Prayer and remembrance' : 'Your recordings'}</small></span><ArrowRight size={18}/></button>)}</div>
        <div className="quote"><BookOpen size={19}/><p>“Indeed, with hardship comes ease.” <small>Qur’an 94:6</small></p></div>
      </>}
      {page === 'discover' && <><PageTitle eyebrow="DISCOVER" title="The catalog" description="Explore recordings from IslamicLib."/><form className="search" onSubmit={(e) => { e.preventDefault(); void loadCatalog(query); }}><Search size={19}/><input aria-label="Search catalog" value={query} maxLength={100} onChange={(e) => setQuery(e.target.value)} placeholder="Search recordings"/><button type="submit">Search</button></form><div className="section-head"><h2>Recordings</h2><button className="text-button" onClick={() => void loadCatalog(query)}>Refresh</button></div>{catalogLoading && <p className="empty" role="status">Loading recordings…</p>}{catalogError && <p className="empty" role="alert">{catalogError}</p>}{!catalogLoading && !catalogError && tracks.length === 0 && <p className="empty">No recordings found.</p>}<div className="track-list">{tracks.map((track) => <article className="track" key={track.id || track.slug}><span className="art"><Music2 size={22}/></span><span className="track-text"><strong>{track.title}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></article>)}</div><p className="footnote">Account sign-in and online playback are not yet available.</p></>}
      {page === 'quran' && <><PageTitle eyebrow="READ & REFLECT" title="The Qur’an" description="Browse all 114 surahs."/>{(chapter || chapterLoading || chapterError) ? <><button className="back" onClick={() => { chapterGeneration.current++; setChapter(null); setChapterError(''); setChapterLoading(false); }}><ArrowLeft size={18}/> All surahs</button>{chapterLoading && <p className="empty" role="status">Loading surah…</p>}{chapterError && <p className="empty" role="alert">{chapterError}</p>}{chapter && <><div className="chapter-head"><p className="eyebrow">SURAH {chapter.id}</p><h2>{chapter.transliteration}</h2><p>{chapter.translation} · {chapter.totalVerses} verses</p></div>{chapter.verses.map((verse) => <article className="verse" key={verse.id}><span className="verse-number">{chapter.id}:{verse.id}</span><p className="arabic" lang="ar" dir="rtl">{verse.text}</p><p>{verse.translation}</p></article>)}</>}</> : <><label className="search"><Search size={19}/><input aria-label="Search surahs" placeholder="Search surahs" value={query} onChange={(e) => setQuery(e.target.value)}/></label><div className="surah-list">{filteredSurahs.map((s) => <button key={s.id} className="surah" onClick={() => void openChapter(s.id)}><span className="number">{s.id}</span><span><strong>{s.transliteration}</strong><small>{s.translation} · {s.totalVerses} verses</small></span><span className="surah-arabic" lang="ar">{s.name}</span></button>)}</div></>}</>}
      {page === 'practice' && <><PageTitle eyebrow="DAILY PRACTICE" title="A moment to pause" description="Prayer times and remembrance, at your pace."/><div className="section-head"><h2>Prayer times</h2><MoonStar size={20}/></div><label className="field">Location<select value={city} onChange={(e) => setCity(e.target.value)}>{prayerPlaces.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label><div className="prayers">{prayerNames.map((name) => <div key={name}><span>{prayerLabels[name].label}</span><strong>{new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: place.timeZone }).format(prayerTimes[name])}</strong></div>)}</div><p className="footnote">Calculated for {place.label} using {place.method}; Asr: {place.madhab}. Verify with your local mosque.</p><div className="section-head"><h2>Remembrance</h2></div><div className="counter"><div><p className="eyebrow">DHIKR COUNTER</p><strong>{count}</strong></div><div className="counter-actions"><button onClick={() => setCount(0)}>Reset</button><button className="count" aria-label="Increase dhikr count" onClick={() => setCount((n) => n + 1)}><Plus/></button></div></div><button className="wide-action" onClick={() => setDuasOpen(!duasOpen)} aria-expanded={duasOpen}><BookOpen size={20}/><span>Qur’anic supplications<small>Browse the desktop collection</small></span><ArrowRight size={18}/></button>{duasOpen && <div>{duas.map((dua) => <article className="verse" key={dua.id}><strong>{dua.title}</strong><p className="arabic" lang="ar" dir="rtl">{dua.arabic}</p><p>{dua.meaning}</p><small>{dua.source}</small></article>)}</div>}</>}
      {page === 'library' && <><PageTitle eyebrow="YOUR COLLECTION" title="Your library" description="Choose audio from your device."/><input ref={input} type="file" accept="audio/*" multiple hidden onChange={(e) => { importFiles(e.target.files); e.currentTarget.value = ''; }}/><button className="import" onClick={() => input.current?.click()}><span className="destination-icon"><Plus/></span><span><strong>Add recordings</strong><small>Choose audio files from your device</small></span><ArrowRight size={18}/></button><div className="section-head"><h2>Selected recordings</h2><span className="muted">{local.length}</span></div>{local.length === 0 ? <div className="empty-card"><Headphones size={28}/><strong>Your listening starts here</strong><p>Choose recordings from your device to listen.</p></div> : <div className="track-list">{local.map((track) => <button className="track" key={track.url} onClick={() => play(track)}><span className="art"><Music2 size={22}/></span><span className="track-text"><strong>{track.name}</strong><small>On this device</small></span><Play size={18}/></button>)}</div>}<p className="footnote">Selected files are kept for this session only.</p></>}
    </main>
    {playing && <div className="mini"><span className="mini-icon"><Music2 size={19}/></span><div><strong>{playing.name}</strong><small>On this device</small></div><button className="icon-button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={() => { if (isPlaying) audio.current?.pause(); else void audio.current?.play(); }}>{isPlaying ? <Pause/> : <Play/>}</button><button className="icon-button" aria-label="Close player" onClick={() => { audio.current?.pause(); setPlaying(null); }}><X size={18}/></button></div>}
    <audio ref={audio} src={playing?.url} onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} onEnded={() => setIsPlaying(false)}/>
    <nav className="nav" aria-label="Main navigation">{tabs.map(({id, label, Icon}) => <button key={id} onClick={() => go(id)} aria-current={page === id ? 'page' : undefined}><span><Icon size={21}/></span><small>{label}</small></button>)}</nav>
  </div>;
}
function PageTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) { return <div className="page-title"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>; }

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
