import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const player = readFileSync('apps/desktop/src/components/BottomPlayer.tsx', 'utf8');
const sleep = readFileSync('apps/desktop/src/components/SleepTimer.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop bottom player layout', () => {
  it('groups quick controls without removing functionality', () => {
    expect(player).toContain('aria-label="Queue and audio tools"');
    expect(player).toContain('aria-label="Listening modes"');
    for (const action of ['openQueue', 'setEqOpen(true)', 'setConnectOpen(true)', 'toggleZenMode', 'toggleMiniPlayer']) expect(player).toContain(action);
    expect(player).toContain('<SleepTimer');
    expect(player).toContain('aria-label="Volume"');
    expect(player).toContain('aria-label="Playback position"');
  });
  it('keeps tools and volume available on smaller windows', () => {
    expect(css).toContain('.bp-right .bp-volume { display: flex; }');
    expect(css).toContain('grid-template-areas: "track transport" "tools tools"');
    expect(css).toContain('.bp-right { grid-area: tools; flex-wrap: wrap;');
    expect(sleep).toContain('`Sleep timer: ${formatRemaining(remaining ?? 0)}`');
  });
});
