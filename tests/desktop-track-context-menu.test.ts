import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const menu = readFileSync('apps/desktop/src/components/TrackContextMenu.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('recording context menu', () => {
  it('identifies the recording or selection without replacing actions', () => {
    expect(menu).toContain('<Artwork track={track} size="small" className="track-context-art" />');
    expect(menu).toContain('<strong title={track.title}>{track.title}</strong>');
    expect(menu).toContain('{resolvedSelection.length} recordings selected');
    for (const action of ['Play now', 'Play next', 'Add to queue', 'Add to favorites', 'Add to playlist', 'Remove from library', 'Play selection', 'Clear selection']) expect(menu).toContain(action);
  });
  it('aligns submenu labels and supports keyboard, disabled, and destructive states', () => {
    expect(menu).toContain('<span>Add to playlist</span>');
    expect(menu).toContain('<span>Add selection to playlist</span>');
    expect(css).toContain('.track-context-subtrigger .track-context-chevron { flex: 0 0 auto; margin-left: auto;');
    expect(css).toContain('.track-context-item[data-highlighted]');
    expect(css).toContain('.track-context-item[data-disabled]');
    expect(css).toContain('.track-context-danger[data-highlighted]');
    expect(css).toContain(':root[data-mode="light"] .track-context-danger');
  });
  it('bounds menu height and respects reduced motion', () => {
    expect(css).toContain('--radix-context-menu-content-available-height');
    expect(css).toContain('overflow-x: hidden; overflow-y: auto');
    expect(css).toContain('@media (prefers-reduced-motion: reduce) { .track-context-menu { animation: none; } }');
  });
});
