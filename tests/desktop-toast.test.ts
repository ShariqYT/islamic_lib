import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = readFileSync('apps/desktop/src/App.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop toast animation', () => {
  it('centers a stationary wrapper and animates the toast vertically from above', () => {
    expect(app).toContain('className="toast-positioner"');
    expect(app).toContain('{ opacity: 0, y: -20 }');
    expect(app).toContain('duration: 0.6, ease: [0.22, 1, 0.36, 1]');
    expect(css).toMatch(/\.toast-positioner\s*\{[^}]*justify-content:\s*center/s);
    expect(css).toMatch(/\.toast-positioner \.toast\s*\{[^}]*position:\s*relative;[^}]*transform:\s*none/s);
    expect(css).not.toContain('@keyframes toast-in');
  });
  it('portals notifications above dialogs, warnings and player overlays', () => {
    expect(app).toContain('{createPortal(<div className="toast-positioner">');
    expect(app).toContain('</div>, document.body)}');
    expect(css).toMatch(/\.toast-positioner\s*\{[^}]*z-index:\s*20000/s);
    expect(css).toContain('pointer-events: auto;');
  });
  it('has an accessible dismiss control and contains the progress bar', () => {
    expect(app).toContain('className="toast-message" role="status"');
    expect(app).toContain('aria-label="Dismiss notification"');
    expect(css).toContain('padding: 12px 12px 15px; border-radius: 16px; overflow: hidden');
    expect(css).toContain(':root[data-power="power-saver"] .toast-progress-fill { animation: none; }');
  });
  it('honours reduced motion and clears the dismissal timer', () => {
    expect(app).toContain('initial={quietMotion ? false : { opacity: 0, y: -20 }}');
    expect(app).toContain('useEffect(() => () => window.clearTimeout(toastTimer.current), []);');
  });
  it('resets the decorative countdown for each toast and shares its dismissal duration', () => {
    expect(app).toContain('const TOAST_DURATION_MS = 4500;');
    expect(app).toContain('window.setTimeout(() => setToastState(""), TOAST_DURATION_MS)');
    expect(app).toContain('setToastRevision((revision) => revision + 1)');
    expect(app).toContain('key={toastRevision} className="toast-progress-fill"');
    expect(app).toContain('animationDuration: `${TOAST_DURATION_MS}ms`');
    expect(app).toContain('className="toast-progress" aria-hidden="true"');
    expect(css).toContain('@keyframes toast-countdown');
    expect(css).toContain('@media (prefers-reduced-motion: reduce) { .toast-progress-fill { animation: none; } }');
  });
});
