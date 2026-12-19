import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const chrome = readFileSync('apps/desktop/src/components/WindowChrome.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop window chrome', () => {
  it('shows actual listening context without inventing a track', () => {
    expect(chrome).toContain('s.tracks.find((track) => track.id === s.currentId)');
    expect(chrome).toContain('playing ? "PLAYING" : "PAUSED"');
    expect(chrome).not.toContain('YOUR SPACE TO LISTEN');
    expect(css).toContain('.window-chrome::after { content: none; }');
    expect(css).toContain('.window-context-track');
  });
  it('preserves drag region, window actions and compact layouts', () => {
    expect(chrome).toContain('data-tauri-drag-region');
    expect(chrome).not.toContain('startDragging()'); // Tauri's drag region already handles native double-clicks.
    expect(chrome).toContain('aria-label="Window controls"');
    expect(chrome).toContain('aria-label="Help and tools"');
    expect(chrome).toContain('disabled={!isNativeDesktop}');
    expect(css).toContain('@media (max-width: 760px) { .window-chrome-context { display: none; }');
  });
});
