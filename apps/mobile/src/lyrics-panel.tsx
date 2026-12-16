import { ChoiceField } from './choice-field';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
import type { CatalogLyrics } from './discovery';

type Line = { time: number | null; text: string; transliteration?: string; translation?: string };

// Determine direction from the displayed lyric alone, not its translation or transliteration.
export function lyricDirection(text: string): 'rtl' | 'ltr' {
  const first = text.match(/\p{L}/u)?.[0];
  return first && /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u.test(first) ? 'rtl' : 'ltr';
}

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

export function LyricsPanel({ lyrics, catalogLyrics, elapsed, powerMode, onSeek, loading, loadError, onRetry, isCatalog, duration = 0, playing = false, speed = 1 }: { lyrics?: string; catalogLyrics?: CatalogLyrics | null; elapsed: number; powerMode: 'power-saver' | 'balanced' | 'performance'; onSeek: (seconds: number) => void; loading?: boolean; loadError?: boolean; onRetry: () => void; isCatalog?: boolean; duration?: number; playing?: boolean; speed?: number }) {
  const [showTranslation, setShowTranslation] = useState(false);
  const activeRef = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const userScrolledAt = useRef(0);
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
  const initialActive = lines.reduce((last, line, index) => line.time !== null && line.time <= elapsed ? index : last, -1);
  const [liveActive, setLiveActive] = useState(initialActive);
  const active = timed ? liveActive : -1;
  useEffect(() => {
    if (!timed) { setLiveActive(-1); return; }
    const baseTime = Math.max(0, elapsed), baseClock = performance.now();
    const reduced = powerMode === 'power-saver' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const renderProgress = (now: number) => {
      const seconds = baseTime + (playing && !reduced ? Math.min(1.5, Math.max(0, (now - baseClock) / 1000)) * speed : 0);
      let index = -1;
      for (let i = 0; i < lines.length; i++) if (lines[i]!.time !== null && lines[i]!.time! <= seconds) index = i;
      setLiveActive((previous) => previous === index ? previous : index);
      const start = lines[index]?.time;
      const next = lines.slice(index + 1).find((line) => line.time !== null)?.time ?? (duration > 0 ? duration : null);
      const progress = start !== null && start !== undefined && next !== null && next > start ? Math.max(0, Math.min(1, (seconds - start) / (next - start))) : 0;
      activeRef.current?.style.setProperty('--lyric-progress', `${progress * 100}%`);
      if (playing && !reduced && !document.hidden) frame = requestAnimationFrame(renderProgress);
    };
    renderProgress(baseClock);
    return () => cancelAnimationFrame(frame);
  }, [elapsed, lines, timed, playing, speed, duration, powerMode]);
  useEffect(() => {
    const start = lines[active]?.time;
    const end = lines.slice(active + 1).find((line) => line.time !== null)?.time ?? (duration > 0 ? duration : null);
    const progress = start !== null && start !== undefined && end !== null && end > start ? Math.max(0, Math.min(1, (elapsed - start) / (end - start))) : 0;
    activeRef.current?.style.setProperty('--lyric-progress', `${progress * 100}%`);
    const container = linesRef.current, current = activeRef.current;
    if (container && current && Date.now() - userScrolledAt.current >= 4000 && typeof container.scrollTo === 'function') {
      const top = container.scrollTop + current.getBoundingClientRect().top - container.getBoundingClientRect().top - (container.clientHeight - current.clientHeight) / 2;
      container.scrollTo({ top: Math.max(0, top), behavior: powerMode === 'power-saver' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }, [active, lines, duration, powerMode]);

  return <LocalizedTree language={useMobileLanguage()}><section className="lyrics-panel" aria-label="Recording lyrics">
    <header className="tool-panel-head"><div><p className="eyebrow">{timed ? 'LIVE LYRICS' : 'LYRICS'}</p><strong>{timed ? 'Synced lyrics' : 'Recording lyrics'}</strong></div></header>
    {loading ? <p className="footnote">Loading published lyrics…</p> : loadError ? <p className="footnote">Could not load lyrics. <button type="button" className="text-button" onClick={onRetry}>Retry</button></p> : <>
    {(translation || lines.some(line => line.translation)) && <ChoiceField label="Language" value={showTranslation ? 'translation' : 'original'} options={[{ value: 'original', label: 'Original' }, { value: 'translation', label: catalogLyrics?.translationLanguage || 'Translation' }]} onChange={(value) => setShowTranslation(value === 'translation')}/>}
    {!lines.length && !translation ? <p className="footnote">{isCatalog ? 'No published lyrics are available for this recording.' : 'No embedded or sidecar lyrics were found for this recording.'}</p> : <>
      {lines.length > 0 && <div ref={linesRef} className={`lyrics-lines${timed ? '' : ' is-plain'}`} onWheel={() => { userScrolledAt.current = Date.now(); }} onTouchMove={() => { userScrolledAt.current = Date.now(); }} onPointerDown={() => { userScrolledAt.current = Date.now(); }} aria-live={timed ? 'off' : undefined}>{lines.map((line, index) => <div key={`${index}-${line.time ?? 'plain'}`} ref={index === active ? activeRef : undefined} className={`lyrics-line${index === active ? ' is-active' : timed && index < active ? ' is-past' : timed && index === active + 1 ? ' is-next' : ''}`} dir={lyricDirection(showTranslation ? line.translation || line.text : line.text)} aria-current={index === active ? 'time' : undefined}><p>{line.time !== null ? <button className="lyric-seek" type="button" onClick={() => onSeek(line.time!)} dir="auto">{showTranslation ? line.translation || line.text : line.text}</button> : (showTranslation ? line.translation || line.text : line.text)}</p>{!showTranslation && line.transliteration && <p className="lyrics-transliteration" dir="auto">{line.transliteration}</p>}{!showTranslation && line.translation && <p className="lyrics-translation" dir="auto">{line.translation}</p>}</div>)}</div>}
      {translation && showTranslation && <div className="lyrics-translation-block"><p className="eyebrow">TRANSLATION{catalogLyrics?.translationLanguage ? ` · ${catalogLyrics.translationLanguage}` : ''}</p>{translation.split(/\r?\n/).filter(Boolean).map((line, index) => <p key={index} dir="auto">{line}</p>)}</div>}
    </>}
    </>}
  </section></LocalizedTree>;
}
