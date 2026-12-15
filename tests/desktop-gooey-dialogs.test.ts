import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const base = 'apps/desktop/src/components/';
const modal = readFileSync(`${base}ui/gooey-modal.tsx`, 'utf8');
const tour = readFileSync(`${base}AppTour.tsx`, 'utf8');
const shortcuts = readFileSync(`${base}ShortcutsDialog.tsx`, 'utf8');
const report = readFileSync(`${base}ReportDialog.tsx`, 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop gooey help surfaces', () => {
  it('animates the shortcut and report shells to their own launchers', () => {
    expect(shortcuts).toContain('sourceSelector=".window-shortcuts"');
    expect(report).toContain('sourceSelector=".window-report"');
    expect(modal).toContain('<AnimatePresence>');
    expect(modal).toContain('className="gooey-modal-dim"');
    expect(modal).toContain('source.height / (panelHeight || 400)');
    expect(modal).toContain('duration: quietMotion ? 0 : 0.08');
    expect(modal).toContain('delay: 0.52');
  });
  it('animates the tour card and respects reduced motion and power saver', () => {
    expect(tour).toContain('const tourOrigin = launcher');
    expect(tour).toContain('<AnimatePresence>');
    expect(tour).toContain('reducedMotion || powerSaver');
    expect(modal).toContain('reducedMotion || powerSaver');
    expect(css).toContain(':root[data-power="power-saver"] .tour-card { transition: none; }');
  });
  it('keeps modal escape, focus and scroll behavior', () => {
    expect(modal).toContain('closeRef.current()');
    expect(modal).toContain('document.body.style.overflow = overflow');
    expect(modal).toContain('document.querySelector<HTMLElement>(props.sourceSelector)?.focus()');
    expect(modal).toContain('event.shiftKey && document.activeElement === items[0]');
  });
});
