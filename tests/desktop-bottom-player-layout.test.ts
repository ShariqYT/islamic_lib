import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const player = readFileSync('apps/desktop/src/components/BottomPlayer.tsx', 'utf8');
const sleep = readFileSync('apps/desktop/src/components/SleepTimer.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop bottom player layout', () => {
  it('puts quick controls in a keyboard-accessible menu without removing functionality', () => {
    expect(player).toContain('<DropdownMenu.Trigger asChild>');
    expect(player).toContain('aria-label="Player tools"');
    expect(player).toContain('side="top" align="end" sideOffset={22}');
    expect(player).toContain('Playback tools</DropdownMenu.Label>');
    expect(player).toContain('Listening modes</DropdownMenu.Label>');
    for (const action of ['openQueue', 'setEqOpen(true)', 'setConnectOpen(true)', 'toggleZenMode', 'toggleMiniPlayer']) expect(player).toContain(action);
    expect(player).toContain('<SleepTimer hideTrigger openRequest={sleepRequest}');
    expect(player).toContain('aria-label="Volume"');
    expect(player).toContain('aria-label="Playback position"');
  });
  it('keeps tools and volume available on smaller windows', () => {
    expect(css).toContain('.bp-right .bp-volume { display: flex; }');
    expect(css).toContain('grid-template-areas: "track" "transport" "tools"');
    expect(css).toContain('.bp-right { grid-area: tools; flex-wrap: wrap;');
    expect(sleep).toContain('`Sleep timer: ${formatRemaining(remaining ?? 0)}`');
    expect(sleep).toContain('if (!openRequest) return;');
    expect(css).toContain('.bp-tools-menu');
  });
});

describe('player tools animation', () => {
  it('opens and closes from the trigger and respects motion preferences', () => {
    expect(css).toContain('var(--radix-dropdown-menu-content-transform-origin)');
    expect(css).toContain('.bp-tools-menu[data-state="open"] { animation: bp-tools-in');
    expect(css).toContain('.bp-tools-menu[data-state="closed"] { animation: bp-tools-out');
    expect(css).toContain('bp-tools-content-out .08s');
    expect(css).toContain(':root[data-power="power-saver"] .bp-tools-menu[data-state]');
  });
});

describe('bottom player artwork background', () => {
  it('uses the selected artwork as a visible, non-interactive background', () => {
    expect(player).toContain('track?.artworkUrl && <div className="bp-artwork-backdrop"');
    expect(css).toContain('.bp-artwork-backdrop { opacity: .62; }');
    expect(css).toContain('filter: blur(10px) saturate(1.25)');
    expect(css).toContain(':root[data-power="power-saver"] .bp-artwork-backdrop img { filter: none; transform: none; }');
  });
});

describe('centered playback controls', () => {
  it('keeps the favorite button full size while the recording title truncates', () => {
    expect(css).toContain('.bp-left .bp-track { flex: 0 1 400px; min-width: 0; }');
    expect(css).toContain('.bp-left .bp-fav { flex: 0 0 38px; }');
  });
  it('uses balanced columns or a centered transport row at narrow widths', () => {
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)');
    expect(css).toContain('.bp-center { justify-self: center; }');
    expect(css).toContain('@media (max-width: 700px)');
  });
});

describe('player tools keyboard and guided tour', () => {
  const stage = readFileSync('apps/desktop/src/components/Stage.tsx', 'utf8');
  const tour = readFileSync('apps/desktop/src/components/AppTour.tsx', 'utf8');
  it('does not trigger playback keys while navigating a menu or dialog', () => {
    expect(stage).toContain(`e.target.closest('[role="menu"], [role="dialog"]')`);
    expect(sleep).toContain('role="dialog" aria-label="Sleep timer"');
  });
  it('opens player tools and spotlights the actual menu options in the tour', () => {
    expect(player).toContain('data-tour="player-tools"');
    for (const option of ['zen-option', 'compact-option']) {
      expect(player).toContain(`data-tour="${option}"`);
      expect(tour).toContain(`data-tour="${option}"`);
    }
    expect(tour).toContain('surface: "tools"');
  });
});
