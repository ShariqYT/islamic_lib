import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pages = readFileSync('apps/desktop/src/pages/Pages.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');
const home = pages.slice(pages.indexOf('function Home('), pages.indexOf('function LibraryPage()'));

describe('Listening Room layout', () => {
  it('keeps the empty and populated states in a scoped responsive layout', () => {
    expect(home).toContain('className="listening-room listening-room--empty"');
    expect(home).toContain('className="listening-room"');
    expect(home).toContain('isNativeDesktop ? "Choose your music folder" : "Add audio files"');
    expect(home).toContain('setPage("online")');
    expect(css).toContain('@container (max-width: 600px)');
    expect(css).toContain('.listening-room .stats-two-col { grid-template-columns: minmax(0, 1fr); }');
  });
  it('features the actual recording and retains playback and filtering', () => {
    expect(home).toContain('<h2 title={spotlight.title}>{spotlight.title}</h2>');
    expect(home).toContain('play(spotlight.id)');
    expect(home).toContain('onClick={shuffleAll}');
    expect(home).toContain('<TrackList items={filteredRoom}'); // filter is also used in the track list
  });
  it('gives recording titles room without removing card actions', () => {
    expect(css).toContain('.listening-room .card-tile.group .card-title > strong { grid-column: 1 / -1');
    expect(css).toContain('.listening-room .card-tile.group .card-title > div { grid-column: 2; grid-row: 3; }');
    expect(home).toContain('<TrackCard');
  });
});
