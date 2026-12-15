import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const page = readFileSync('apps/desktop/src/pages/OnlinePage.tsx', 'utf8');
const media = readFileSync('apps/desktop/src/components/Media.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('online catalog discovery', () => {
  it('retains filters and makes mood selection explicit', () => {
    expect(page).toContain('className="catalog-discovery"');
    for (const label of ['Language', 'Recording type', 'Instrumentation', 'Sort']) expect(page).toContain(`ariaLabel="${label}"`);
    expect(page).toContain('aria-label="Search inside lyrics"');
    expect(page).toContain('aria-pressed={mood === station.mood}');
    expect(page).toContain('Clear selection');
    expect(css).toContain('@container (max-width: 520px)');
  });
  it('keeps failure details available and retry usable', () => {
    expect(page).toContain('className="catalog-preview-notice" role="status"');
    expect(page).toContain('<summary>Connection details</summary><p>{liveCatalogError}</p>');
    expect(page).toContain('setPreviewCatalog(false)');
    expect(page).toContain('aria-label="Loading catalog"');
  });
  it('keeps discovery compact and groups playback with the visible results', () => {
    expect(page).toContain('className="catalog-results-head"');
    expect(page).toContain('playTracks(visibleItems)');
    expect(css).toContain('.online-catalog .station-card { min-height: 58px');
    expect(css).toContain('.online-catalog .card-tile.group .card-detail-link { display: -webkit-box');
  });
  it('does not offer library deletion in catalog cards or their context menus', () => {
    const catalogCards = page.split('\n').filter((line) => line.includes('<TrackCard '));
    expect(catalogCards).toHaveLength(3);
    expect(catalogCards.every((card) => card.includes('allowRemoveFromLibrary={false}'))).toBe(true);
    expect(media).toContain('{allowRemoveFromLibrary && track.source !== "online" && <HintTooltip label="Remove from library"');
    expect(media).toContain('playbackContext={playbackContext} allowRemoveFromLibrary={allowRemoveFromLibrary}');
    const context = readFileSync('apps/desktop/src/components/TrackContextMenu.tsx', 'utf8');
    expect(context).toContain('allowRemoveFromLibrary && track.source !== "online"');
    expect(context).toContain('allowRemoveFromLibrary && selectedTrackList().every((item) => item.source !== "online")');
    expect(context).toContain('Add to favorites');
    expect(context).toContain('Remove from favorites');
  });
  it('provides separate playback and detail controls without nested buttons', () => {
    expect(page).not.toContain('className="card-open"');
    expect(page).toContain('onOpenDetails={() => setDetailSlug(track.slug!)}');
    expect(media).toContain('className="card-detail-link"');
    expect(media).toContain('className="card-view-details"');
    expect(page).toContain('allowRemoveFromLibrary={false}');
    expect(media).toContain('if (isCatalogDemo(track.slug)) return <span className="source-badge">Sample</span>');
    expect(media).toContain('aria-label={`Play ${track.title}`}');
  });
});
