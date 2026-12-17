import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');
const stage = readFileSync('apps/desktop/src/components/Stage.tsx', 'utf8');

describe('desktop sidebar layout', () => {
  it('uses a rounded inset panel that enters from the left', () => {
    expect(css).toContain('margin: 4px 6px 8px;');
    expect(css).toContain('border-radius: 18px;');
    expect(css).toContain('@keyframes sidebar-enter');
    expect(css).toContain('transform: translateX(-18px)');
    expect(css).toContain('transition: grid-template-columns .46s');
  });
  it('keeps branding in the title bar without repeating it in the sidebar', () => {
    const header = stage.slice(stage.indexOf('<div className="sidebar-brand">'), stage.indexOf('{tip(', stage.indexOf('<div className="sidebar-brand">')));
    expect(header).toContain('Navigation');
    expect(header).not.toContain('IslamicLib');
    expect(header).not.toContain('sidebar-brand-mark');
    expect(header).toContain('sidebar-toggle');
  });
  it('centers collapsed icons even when items have counts or are hovered', () => {
    expect(css).toMatch(/\.app-collapsed \.sidebar-item-label,\s*\.app-collapsed \.sidebar-item-count\s*\{[^}]*position: absolute; width: 0; margin: 0; flex: none;/s);
    expect(css).toContain('.app-collapsed .sidebar-search kbd { flex: none; width: 0; margin: 0; }');
    expect(css).toContain('.app-collapsed .sidebar-item:active { transform: none; }');
    expect(css).toContain('.app-collapsed .sidebar-item-foot { padding-top: 0; }');
    expect(stage).toContain('counts[item.countKey] > 0');
  });
  it('keeps a usable compact rail and quiet motion settings', () => {
    expect(stage).toContain('aria-expanded={!collapsed}');
    expect(css).toContain('.app-collapsed .sidebar-search { gap: 0; }');
    expect(css).toContain('.app-collapsed .sidebar-nav { scrollbar-width: none; }');
    expect(css).toContain(':root[data-power="power-saver"] .sidebar-brand-text');
    expect(css).toContain('animation: none !important;');
  });
});
