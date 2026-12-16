import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { SurahSummary } from '../../desktop/src/services/quran';

const PAGE_SIZE = 12;
/** Show a small batch first, then progressively render more as the reader scrolls. */
export function SurahList({ surahs, query, onQuery, onOpen }: { surahs: Pick<SurahSummary, 'id' | 'name' | 'transliteration' | 'translation' | 'totalVerses'>[]; query: string; onQuery: (query: string) => void; onOpen: (id: number) => void }) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  const sentinel = useRef<HTMLDivElement>(null);
  const filtered = surahs.filter((surah) => `${surah.transliteration} ${surah.translation} ${surah.name} ${surah.id}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  useEffect(() => { setVisible(PAGE_SIZE); }, [query]);
  useEffect(() => {
    const node = sentinel.current;
    if (!node || visible >= filtered.length || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setVisible((count) => Math.min(count + PAGE_SIZE, filtered.length)); }, { rootMargin: '120px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, filtered.length, query]);
  return <section className="surah-directory" aria-label="Surah directory"><div className="section-head"><div><p className="eyebrow">READ THE QUR’AN</p><h2>Surahs</h2></div><span className="surah-total">{surahs.length ? `${filtered.length} surahs` : ''}</span></div><label className="search surah-search"><Search size={19}/><input aria-label="Search surahs" placeholder="Search by name or number" value={query} onChange={(event) => onQuery(event.target.value)}/></label><div className="surah-list">{filtered.slice(0, visible).map((surah) => <button key={surah.id} className="surah" onClick={() => onOpen(surah.id)}><span className="number">{surah.id}</span><span><strong>{surah.transliteration}</strong><small>{surah.translation} · {surah.totalVerses} verses</small></span><span className="surah-arabic" lang="ar" dir="rtl">{surah.name}</span><ArrowRight className="surah-arrow" size={16} aria-hidden="true"/></button>)}</div>{surahs.length > 0 && filtered.length === 0 && <p className="footnote">No matching surahs. Try another name or number.</p>}{visible < filtered.length && <div className="surah-more" ref={sentinel}><button type="button" className="text-button" onClick={() => setVisible((count) => Math.min(count + PAGE_SIZE, filtered.length))}>Show more surahs</button></div>}</section>;
}
