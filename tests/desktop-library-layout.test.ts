import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { availableLibrarySort, libraryMetadataColumns, librarySortOptions } from '../apps/desktop/src/lib/libraryPresentation';
import type { Track } from '../apps/desktop/src/types';
const pages = readFileSync('apps/desktop/src/pages/Pages.tsx', 'utf8');
const library = pages.slice(pages.indexOf('function LibraryPage('), pages.indexOf('function AlbumsPage('));
const media = readFileSync('apps/desktop/src/components/Media.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('all recordings layouts', () => {
  it('replaces the empty table with actionable empty and no-results states', () => {
    expect(library).toContain('items.length === 0 ?');
    expect(library).toContain('Your library is empty');
    expect(library).toContain('No recordings found');
    expect(library).toContain('onClick={onImportFolder}');
    expect(library).toContain('onClick={() => setQuery("")}');
    expect(library).toContain('disabled={!itemIds.length}');
    expect(pages).toContain('<LibraryPage onImportFolder={onImportFolder} />');
  });
  it('retains selection and playback context and exposes the selected layout', () => {
    expect(library).toContain('aria-pressed={view === "list"}');
    expect(library).toContain('aria-pressed={view === "grid"}');
    expect(library).toContain('data-selectable-track-ids={itemIds.join(",")}');
    expect(library).toContain('<TrackCard key={t.id} track={t} order={itemIds} librarySort={effectiveSort} />');
    expect(library).toContain('usePlayer.getState().play(itemIds[0], itemIds)');
    expect(media).toContain('className="card-track-title" title={track.title}');
  });
  it('uses wider cards, multiline titles and responsive table columns', () => {
    expect(css).toContain('.library-grid .card-track-title');
    expect(css).toContain('-webkit-line-clamp: 4');
    expect(css).toContain('grid-template-columns: repeat(auto-fill, minmax(215px, 1fr))');
    expect(css).toContain('.library-page.no-reciters .track-table-enhanced .col-reciter');
    expect(css).toContain('.library-grid .card-sub--fallback { display: none; }');
    expect(css).toContain('@container (max-width: 620px)');
    expect(css).toContain('.library-page .list.track-table-enhanced .row-actions { display: flex; }');
    expect(css).toContain('.library-page .list.track-table-enhanced .list-head .col-title { display: block; }');
  });
});

describe('recording metadata presentation', () => {
  it('hides only columns containing scanner placeholder values', () => {
    const fallback = { reciter: 'On this device', album: 'Local files' } as Track;
    expect(libraryMetadataColumns([fallback])).toEqual({ reciter: false, album: false, category: false });
    expect(libraryMetadataColumns([{ reciter: 'Unknown reciter', album: 'Unknown album' } as Track])).toEqual({ reciter: false, album: false, category: false });
    expect(libraryMetadataColumns([fallback, { reciter: 'An artist', album: 'A record', genre: 'Nasheed' } as Track])).toEqual({ reciter: true, album: true, category: true });
    expect(libraryMetadataColumns([{ ...fallback, recordingType: 'NAAT' }])).toEqual({ reciter: false, album: false, category: true });
  });
});

describe('metadata-aware library sorting', () => {
  it('offers only relevant choices and falls back safely after a rescan', () => {
    const none = libraryMetadataColumns([{ reciter: 'On this device', album: 'Local files' } as Track]);
    expect(librarySortOptions(none).map((option) => option.value)).toEqual(['title', 'length']);
    expect(availableLibrarySort('album', none)).toBe('title');
    expect(availableLibrarySort('reciter', none)).toBe('title');
    expect(availableLibrarySort('length', none)).toBe('length');
    const tagged = libraryMetadataColumns([{ reciter: 'Artist', album: 'Album' } as Track]);
    expect(librarySortOptions(tagged).map((option) => option.value)).toEqual(['title', 'reciter', 'album', 'length']);
    expect(availableLibrarySort('album', tagged)).toBe('album');
  });
  it('keeps the active sort understandable in compact and grid views', () => {
    expect(library).toContain('options={librarySortOptions(metadata)}');
    expect(library).toContain('<TrackList items={items} librarySort={effectiveSort} />');
    expect(media).toContain('library-sort-detail--album');
    expect(media).toContain('librarySort === "album" ? track.album : track.reciter');
  });
});
