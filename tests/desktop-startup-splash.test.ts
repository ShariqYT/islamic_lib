import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const config = JSON.parse(readFileSync('apps/desktop/src-tauri/tauri.conf.json', 'utf8'));
const native = readFileSync('apps/desktop/src-tauri/src/lib.rs', 'utf8');
const html = readFileSync('apps/desktop/index.html', 'utf8');
const app = readFileSync('apps/desktop/src/App.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop startup', () => {
  it('shows the window without waiting for fonts, animations or frontend callbacks', () => {
    expect(config.app.windows.find((window: { label: string }) => window.label === 'main').visible).toBe(true);
    expect(native).not.toContain('show_main_window');
    expect(app).not.toContain('StartupSplash');
    expect(app).toContain('<AnimatePresence mode="wait" initial={false}>');
  });
  it('paints a themed lightweight shell before the real app replaces it', () => {
    expect(html).toContain('class="boot-shell" role="status"');
    expect(html).toContain(':root[data-mode="light"] .boot-shell');
    expect(html).toContain('nasheedlibrary-ui-v1');
    expect(html).not.toContain('aria-valuenow');
  });
  it('animates the real workspace without an overlay and respects motion settings', () => {
    expect(css).toContain('prefers-reduced-motion: no-preference');
    expect(css).toContain(':root:not([data-power="power-saver"]) .app-launch');
    expect(css).toContain('@keyframes launch-content');
    expect(css).toContain(':focus-within');
    expect(css).not.toContain('.startup-splash');
  });
});
