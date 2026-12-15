import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { searchResultTitle } from '../apps/desktop/src/lib/search-result-title';

const app = readFileSync('apps/desktop/src/App.tsx', 'utf8');

describe('recordings in desktop search', () => {
  it('cleans common filename noise only for display', () => {
    expect(searchResultTitle('I_Rise - Muhammad (320 kbps)', true)).toBe('I Rise - Muhammad');
    expect(searchResultTitle('في حب - Nasheed (320k) (youtube)', true)).toBe('في حب - Nasheed');
    expect(searchResultTitle('Song (Live) (2023)', true)).toBe('Song (Live) (2023)');
    expect(searchResultTitle('Title_Of_Track (320k)', false)).toBe('Title_Of_Track (320k)');
    expect(searchResultTitle('(youtube)', true)).toBe('(youtube)');
  });
  it('renders recording artwork with a fallback and preserves original search text', () => {
    expect(app).toContain('<SearchResultArtwork src={c.artworkUrl} />');
    expect(app).toContain('"/brand/universal-artwork.jpg"');
    expect(app).toContain('`${t.title} ${t.reciter} ${t.album}`.toLowerCase().includes(q)');
    expect(app).toContain('originalTitle: t.title');
    expect(app).toContain('absoluteUrl(t.artworkUrl)');
  });
});
