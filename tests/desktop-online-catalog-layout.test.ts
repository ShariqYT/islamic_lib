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
    expect(page).toContain('className="empty-state catalog-message" role="alert"');
    expect(page).toContain('<summary>Technical details</summary><p>{error}</p>');
    expect(page).toContain('onClick={() => void loadBrowse()}');
    expect(page).toContain('aria-label="Loading catalog"');
  });
  it('provides separate playback and detail controls without nested buttons', () => {
    expect(page).not.toContain('className="card-open"');
    expect(page).toContain('onOpenDetails={() => setDetailSlug(track.slug!)}');
    expect(media).toContain('className="card-detail-link"');
    expect(media).toContain('aria-label={`Play ${track.title}`}');
  });
});
