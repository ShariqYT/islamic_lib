import { ChoiceField } from './choice-field';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
import type { CatalogLyrics } from './discovery';

type Line = { time: number | null; text: string; transliteration?: string; translation?: string };

function parseLyrics(value: string): Line[] {
  return value.split(/\r?\n/).flatMap<Line>((raw) => {
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    const stamps = [...raw.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if (!text || /^\[[a-z]+:/i.test(raw.trim())) return [];
    if (!stamps.length) return [{ time: null, text }];
    return stamps.map((stamp) => ({
      time: Number(stamp[1]) * 60 + Number(stamp[2]) + Number(`0.${stamp[3] ?? '0'}`),
      text,
    }));
  });
}

export function LyricsPanel({ lyrics, catalogLyrics, elapsed, powerMode, onSeek, loading, loadError, onRetry, isCatalog }: { lyrics?: string; catalogLyrics?: CatalogLyrics | null; elapsed: number; powerMode: 'power-saver' | 'balanced' | 'performance'; onSeek: (seconds: number) => void; loading?: boolean; loadError?: boolean; onRetry: () => void; isCatalog?: boolean }) {
  const [showTranslation, setShowTranslation] = useState(false);
  const activeRef = useRef<HTMLParagraphElement>(null);
  const lines = useMemo(() => {
    if (catalogLyrics?.lines?.length) return catalogLyrics.lines.map((line) => ({
      time: line.startMs / 1000,
      text: line.text,
      transliteration: line.transliteration,
      translation: line.translation,
    }));
    return parseLyrics(catalogLyrics?.unsyncedText ?? lyrics ?? '');
  }, [catalogLyrics, lyrics]);
  const translation = catalogLyrics?.unsyncedTranslation?.trim();
  const timed = lines.some((line) => line.time !== null);
  let active = -1;
  if (timed) for (let index = 0; index < lines.length; index++) if (lines[index]!.time !== null && lines[index]!.time! <= elapsed) active = index;
  useEffect(() => { activeRef.current?.scrollIntoView({ behavior: powerMode === 'power-saver' ? 'auto' : 'smooth', block: 'center' }); }, [active, powerMode]);

  return <LocalizedTree language={useMobileLanguage()}><section className="lyrics-panel" aria-label="Recording lyrics">
    <header className="tool-panel-head"><div><p className="eyebrow">LYRICS</p><strong>{timed ? 'Synced lyrics' : 'Recording lyrics'}</strong></div></header>
    {loading ? <p className="footnote">Loading published lyrics…</p> : loadError ? <p className="footnote">Could not load lyrics. <button type="button" className="text-button" onClick={onRetry}>Retry</button></p> : <>
    {(translation || lines.some(line => line.translation)) && <ChoiceField label="Language" value={showTranslation ? 'translation' : 'original'} options={[{ value: 'original', label: 'Original' }, { value: 'translation', label: catalogLyrics?.translationLanguage || 'Translation' }]} onChange={(value) => setShowTranslation(value === 'translation')}/>}
    {!lines.length && !translation ? <p className="footnote">{isCatalog ? 'No published lyrics are available for this recording.' : 'No embedded or sidecar lyrics were found for this recording.'}</p> : <>
      {lines.length > 0 && <div className="lyrics-lines" aria-live={timed ? 'off' : undefined}>{lines.map((line, index) => <div key={`${index}-${line.time ?? 'plain'}`} className={`lyrics-line${index === active ? ' is-active' : ''}`}><p ref={index === active ? activeRef : undefined}>{line.time !== null ? <button className="lyric-seek" type="button" onClick={() => onSeek(line.time!)} dir="auto">{showTranslation ? line.translation || line.text : line.text}</button> : (showTranslation ? line.translation || line.text : line.text)}</p>{!showTranslation && line.transliteration && <p className="lyrics-transliteration" dir="auto">{line.transliteration}</p>}{!showTranslation && line.translation && <p className="lyrics-translation" dir="auto">{line.translation}</p>}</div>)}</div>}
      {translation && showTranslation && <div className="lyrics-translation-block"><p className="eyebrow">TRANSLATION{catalogLyrics?.translationLanguage ? ` · ${catalogLyrics.translationLanguage}` : ''}</p>{translation.split(/\r?\n/).filter(Boolean).map((line, index) => <p key={index} dir="auto">{line}</p>)}</div>}
    </>}
    </>}
  </section></LocalizedTree>;
}
