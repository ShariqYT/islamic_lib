import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const splash = readFileSync('apps/desktop/src/components/StartupSplash.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop launch splash', () => {
  it('reveals the native window on a painted frame and bounds its wait for fonts', () => {
    expect(splash).toContain('secondFrame = window.requestAnimationFrame');
    expect(splash).toContain('invoke("show_main_window")');
    expect(splash).toContain('Promise.race([fontsReady, fontDeadline])');
    expect(splash).toContain('window.setTimeout(resolve, 300)');
    expect(splash).toContain('if (cancelled) return');
    expect(splash).toContain('window.clearTimeout(leaveTimer)');
  });
  it('respects motion preferences without restarting when power settings change', () => {
    expect(splash).toContain('const initialPowerMode = useRef(powerMode)');
    expect(splash).toContain('prefers-reduced-motion: reduce');
    expect(splash).toContain('reduced ? 0 : 380');
    expect(css).toContain(':root[data-power="power-saver"] .startup-splash');
    expect(css).toContain('@media (prefers-reduced-motion: reduce) { .startup-splash');
  });
  it('uses themed colors and an indeterminate indicator rather than fake progress', () => {
    expect(splash).toContain('splash-brand-mark');
    expect(splash).not.toContain('splash-orbit');
    expect(splash).not.toContain('A quieter moment');
    expect(css).toContain('var(--accent)');
    expect(splash).toContain('splash-loading-indicator');
    expect(splash).not.toContain('aria-valuenow');
    expect(splash).toContain('role="status"');
  });
});
