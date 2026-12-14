import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { BookOpen, ChevronDown, ArrowLeft, Search, RotateCcw } from 'lucide-react';
import { hisnChapters } from '../../desktop/src/data/hisnIndex';

type Entry = { ID: number; ARABIC_TEXT: string; TRANSLATED_TEXT?: string; LANGUAGE_ARABIC_TRANSLATED_TEXT?: string; REPEAT: number };
export function Hisn() {
  const [search, setSearch] = useState('');
  const [chapter, setChapter] = useState<number | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [status, setStatus] = useState('');
  const [attempt, setAttempt] = useState(0);
  const chapters = hisnChapters.filter((item) => `${item.id} ${item.title}`.toLowerCase().includes(search.trim().toLowerCase()));
  useEffect(() => {
    if (chapter === null) return;
    let active = true;
    setStatus('Loading chapter…'); setEntries([]);
    const request = isTauri() ? invoke<{ entries: Entry[] }>('hisn_chapter', { id: chapter }) : fetch(`${import.meta.env.DEV ? '' : 'https://islamiclib.vercel.app'}/api/worship/hisn/${chapter}`).then((response) => { if (!response.ok) throw Error(); return response.json() as Promise<{ entries: Entry[] }>; });
    void request.then((result) => { if (active) { if (!Array.isArray(result.entries)) throw Error(); setEntries(result.entries); setStatus(''); } }).catch(() => { if (active) setStatus('Could not load this chapter. Check your connection or try again later; the source may be unavailable.'); });
    return () => { active = false; };
  }, [chapter, attempt]);
  return <details className="hisn-tool"><summary><BookOpen size={19}/><span>Hisn al-Muslim</span><ChevronDown size={17}/></summary>
    {chapter === null ? <div className="hisn-content"><div className="tool-intro"><p className="eyebrow">FORTRESS OF THE MUSLIM</p><h3>Find a remembrance</h3><p>Browse supplications by occasion.</p></div><label className="hisn-search"><Search size={17}/><input aria-label="Search Hisn chapters" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search chapters"/></label><p className="tool-list-label">CHAPTERS <span>{chapters.length}</span></p><div className="hisn-chapters">{chapters.map((item) => <button className="hisn-chapter" key={item.id} onClick={() => setChapter(item.id)}><span>{item.id}</span><strong>{item.title}</strong><ChevronDown size={16}/></button>)}{chapters.length === 0 && <p className="tool-empty">No chapters match your search.</p>}</div></div> : <div className="hisn-content"><button className="text-button hisn-back" onClick={() => setChapter(null)}><ArrowLeft size={16}/> All chapters</button><p className="eyebrow">CHAPTER {chapter}</p><h3>{hisnChapters.find((item) => item.id === chapter)?.title}</h3>{status && <div className="hisn-status" role="status"><p>{status}</p>{status.startsWith('Could not') && <button className="hisn-retry" onClick={() => setAttempt((value) => value + 1)}><RotateCcw size={15}/> Try again</button>}</div>}{!status && !entries.length && <p className="tool-empty">No remembrances found in this chapter.</p>}{entries.map((entry, index) => <article className="hisn-entry" key={`${entry.ID}-${index}`}><div className="hisn-entry-label"><strong>Remembrance {index + 1}</strong>{entry.REPEAT > 1 && <span>Repeat {entry.REPEAT} times</span>}</div><p className="arabic" lang="ar" dir="rtl">{entry.ARABIC_TEXT}</p>{entry.LANGUAGE_ARABIC_TRANSLATED_TEXT && <p className="hisn-transliteration">{entry.LANGUAGE_ARABIC_TRANSLATED_TEXT}</p>}{entry.TRANSLATED_TEXT && <p className="hisn-meaning">{entry.TRANSLATED_TEXT}</p>}</article>)}</div>}
  </details>;
}
