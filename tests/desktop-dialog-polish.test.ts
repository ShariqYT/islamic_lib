import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = 'apps/desktop/src';
const css = readFileSync(`${root}/styles.css`, 'utf8');
const textarea = readFileSync(`${root}/components/ui/textarea.tsx`, 'utf8');
const shortcuts = readFileSync(`${root}/components/ShortcutsDialog.tsx`, 'utf8');
const tour = readFileSync(`${root}/components/AppTour.tsx`, 'utf8');
const report = readFileSync(`${root}/components/ReportDialog.tsx`, 'utf8');

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? tsxFiles(path) : path.endsWith('.tsx') ? [path] : [];
  });
}

describe('desktop dialogs and textareas', () => {
  it('clamps textarea rows and resize height across the desktop app', () => {
    expect(textarea).toContain('Math.max(5, Math.min(10, rows))');
    expect(css).toContain('textarea, .app-textarea {');
    expect(css).toContain('min-height: calc(7.75em + 22px)');
    expect(css).toContain('max-height: calc(15.5em + 22px)');
    const raw = tsxFiles(root).filter((file) => /<textarea\b/.test(readFileSync(file, 'utf8')));
    expect(raw).toEqual([join(root, 'components/ui/textarea.tsx')]);
  });
  it('uses compact shortcut keys and a responsive non-overlapping layout', () => {
    expect(shortcuts).toContain('Shift + ← / →');
    expect(shortcuts).toContain('searchShortcut()');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) auto');
  });
  it('shows accessible tour progress and reports send errors in place', () => {
    expect(tour).toContain('role="progressbar"');
    expect(tour).toContain('aria-valuenow={stepIndex + 1}');
    expect(report).toContain('role="alert"');
    expect(report).toContain('report-diagnostics-details');
    expect(report).not.toContain('the report stays anonymous');
  });
});
