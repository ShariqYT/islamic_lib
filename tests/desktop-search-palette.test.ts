import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = readFileSync('apps/desktop/src/App.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');
const stage = readFileSync('apps/desktop/src/components/Stage.tsx', 'utf8');

describe('desktop search palette', () => {
  it('connects the dialog animation to the sidebar and respects quiet motion', () => {
    expect(app).toContain('document.querySelector<HTMLElement>(".sidebar-search")?.getBoundingClientRect()');
    expect(app).toContain('initial={quietMotion ? false : { opacity: 1, ...origin, borderRadius: 12 }}');
    expect(app).toContain('opacity: { duration: 0.14, delay: 0.42 }');
    expect(app).toContain('className="palette-dim"');
    expect(app).toContain('when: "afterChildren"');
    expect(css).not.toContain('.palette { animation: palette-rise');
  });
  it('preserves playback context and accessible keyboard navigation', () => {
    expect(stage).toContain('aria-haspopup="dialog"');
    expect(app).toContain('aria-modal="true"');
    expect(app).toContain('palettePreviousFocus.current?.focus()');
    expect(app).toContain('scrollIntoView?.({ block: "nearest" })');
    expect(app).toContain('Playback continues while you search');
    expect(app).toContain('e.target instanceof HTMLInputElement');
  });
});
