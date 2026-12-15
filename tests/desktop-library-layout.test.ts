import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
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
    expect(library).toContain('<TrackCard key={t.id} track={t} order={itemIds} />');
    expect(library).toContain('usePlayer.getState().play(itemIds[0], itemIds)');
    expect(media).toContain('className="card-track-title" title={track.title}');
  });
  it('uses wider cards, multiline titles and responsive table columns', () => {
    expect(css).toContain('.library-grid .card-track-title');
    expect(css).toContain('-webkit-line-clamp: 2');
    expect(css).toContain('@container (max-width: 620px)');
    expect(css).toContain('.library-page .list.track-table-enhanced .row-actions { display: flex; }');
    expect(css).toContain('.library-page .list.track-table-enhanced .list-head .col-title { display: block; }');
  });
});
