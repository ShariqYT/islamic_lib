import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { searchShortcut } from '../apps/desktop/src/lib/shortcuts';

const app = readFileSync('apps/desktop/src/App.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');
const stage = readFileSync('apps/desktop/src/components/Stage.tsx', 'utf8');

describe('desktop search palette', () => {
  it('labels the actual shortcut for each platform', () => {
    expect(searchShortcut('Win32')).toBe('Ctrl K');
    expect(searchShortcut('MacIntel')).toBe('⌘ K');
    expect(stage).toContain('<kbd>{searchShortcut()}</kbd>');
    expect(app).toContain('<kbd>{searchShortcut()}</kbd> to search anywhere');
  });
  it('connects the dialog animation to the sidebar and respects quiet motion', () => {
    expect(app).toContain('document.querySelector<HTMLElement>(".sidebar-search")?.getBoundingClientRect()');
    expect(app).toContain('initial={quietMotion ? false : { opacity: 1, ...originTransform, borderRadius: 12 }}');
    expect(app).toContain('opacity: { duration: 0.12, delay: 0.52 }');
    expect(app).toContain('className="palette-dim"');
    expect(app).toContain('className="palette-content"');
    expect(app).toContain('exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : 0.08 } }}');
    expect(app).toContain('origin.sourceHeight / panelHeight');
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
