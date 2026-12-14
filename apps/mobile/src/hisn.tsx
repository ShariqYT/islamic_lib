import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { BookOpen, ChevronDown, ArrowLeft } from 'lucide-react';
import { hisnChapters } from '../../desktop/src/data/hisnIndex';

type Entry = { ID: number; ARABIC_TEXT: string; TRANSLATED_TEXT?: string; LANGUAGE_ARABIC_TRANSLATED_TEXT?: string; REPEAT: number };
export function Hisn() {
  const [search, setSearch] = useState('');
  const [chapter, setChapter] = useState<number | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [status, setStatus] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (chapter === null) return;
    let active = true;
    setStatus('Loading chapter…'); setEntries([]);
    const request = isTauri() ? invoke<{ entries: Entry[] }>('hisn_chapter', { id: chapter }) : fetch(`https://islamiclib.vercel.app/api/worship/hisn/${chapter}`).then((response) => { if (!response.ok) throw Error(); return response.json() as Promise<{ entries: Entry[] }>; });
    void request.then((result) => { if (active) { if (!Array.isArray(result.entries)) throw Error(); setEntries(result.entries); setStatus(''); } }).catch(() => { if (active) setStatus('Could not load this chapter. Check your connection and retry.'); });
    return () => { active = false; };
  }, [chapter, attempt]);
  return <details className="hisn-tool"><summary><BookOpen size={19}/><span>Hisn al-Muslim</span><ChevronDown size={17}/></summary>{chapter === null ? <><label className="field quran-setting">Search chapters<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search chapters"/></label><div className="hisn-chapters">{hisnChapters.filter((item) => `${item.id} ${item.title}`.toLowerCase().includes(search.trim().toLowerCase())).map((item) => <button className="hisn-chapter" key={item.id} onClick={() => setChapter(item.id)}><span>{item.id}</span>{item.title}</button>)}</div></> : <><button className="text-button hisn-back" onClick={() => setChapter(null)}><ArrowLeft size={16}/> All chapters</button><h3>{hisnChapters.find((item) => item.id === chapter)?.title}</h3>{status && <p role="status">{status} {status.startsWith('Could not') && <button className="text-button" onClick={() => setAttempt((value) => value + 1)}>Retry</button>}</p>}{!status && !entries.length && <p>No remembrances found.</p>}{entries.map((entry, index) => <article className="guide-step" key={`${entry.ID}-${index}`}><strong>Remembrance {index + 1}{entry.REPEAT > 1 ? ` · repeat ${entry.REPEAT} times` : ''}</strong><p className="arabic" lang="ar" dir="rtl">{entry.ARABIC_TEXT}</p><p>{entry.TRANSLATED_TEXT || entry.LANGUAGE_ARABIC_TRANSLATED_TEXT}</p></article>)}</>}</details>;
}
