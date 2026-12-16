import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LyricsPanel } from './lyrics-panel';

const base = { elapsed: 2, powerMode: 'balanced' as const, onSeek: () => {}, onRetry: () => {} };
describe('now playing lyrics', () => {
  it('shows published timed lyrics, translations and seek controls', () => {
    const html = renderToStaticMarkup(<LyricsPanel {...base} catalogLyrics={{ lines: [{ startMs: 1000, text: 'Original line', translation: 'Translated line' }] }} />);
    expect(html).toContain('Original line');
    expect(html).toContain('Translated line');
    expect(html).toContain('lyric-seek');
    expect(html).toContain('is-active');
    expect(html).toContain('LIVE LYRICS');
    expect(html).not.toContain('lyrics-lines is-plain');
  });
  it('distinguishes a loading error from no lyrics and provides retry', () => {
    const html = renderToStaticMarkup(<LyricsPanel {...base} loadError />);
    expect(html).toContain('Could not load lyrics');
    expect(html).toContain('Retry');
    expect(html).not.toContain('No embedded');
  });
  it('preserves local untimed lyrics', () => {
    const html = renderToStaticMarkup(<LyricsPanel {...base} lyrics="Local lyric" />);
    expect(html).toContain('Local lyric');
    expect(html).toContain('lyrics-lines is-plain');
    expect(html).not.toContain('lyric-seek');
  });
});

describe('lyric reading direction', () => {
  it('uses the displayed original line rather than an LTR translation', () => {
    const html = renderToStaticMarkup(<LyricsPanel {...base} catalogLyrics={{ lines: [{ startMs: 1000, text: 'يا رب ارحمني', transliteration: 'Ya rab', translation: 'My Lord' }] }} />);
    expect(html).toMatch(/class="lyrics-line is-active" dir="rtl"/);
  });
  it('keeps English original lyrics left to right even with an Arabic translation', () => {
    const html = renderToStaticMarkup(<LyricsPanel {...base} catalogLyrics={{ lines: [{ startMs: 1000, text: 'My Lord', translation: 'يا رب' }] }} />);
    expect(html).toMatch(/class="lyrics-line is-active" dir="ltr"/);
  });
});
