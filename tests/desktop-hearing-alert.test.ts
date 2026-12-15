import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isHighHearingRisk } from '../apps/desktop/src/lib/hearingProtection';

const player = readFileSync('apps/desktop/src/components/BottomPlayer.tsx', 'utf8');
const hearing = readFileSync('apps/desktop/src/lib/hearingProtection.ts', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop hearing protection', () => {
  it('warns for high system output or when system volume cannot be read', () => {
    expect(isHighHearingRisk(50, 100)).toBe(false);
    expect(isHighHearingRisk(51, 79)).toBe(false);
    expect(isHighHearingRisk(51, 80)).toBe(true);
    expect(isHighHearingRisk(51, null)).toBe(true);
    expect(hearing).toContain('cachedSystemVolume: number | null = null');
    expect(hearing).toContain('if (!isNativeDesktop) return null');
    expect(player).toContain('systemVolume === null ? "Your player volume is high."');
    expect(player).not.toContain('Windows volume is ≥80%');
  });
  it('animates from the warning glyph and keeps motion preferences and actions', () => {
    expect(player).toContain('anchorRef={warningIconRef}');
    expect(player).toContain('surface.style.transformOrigin = `${x}px ${y}px`');
    expect(player).toContain('window.innerWidth - width - 12');
    expect(player).toContain('quietMotion = !!reducedMotion || powerSaver');
    expect(player).toContain('onDismiss={() => { volumeInputRef.current?.focus(); dismissWarning(); }}');
    expect(player).toContain('Set player to 50%');
    expect(css).toContain('--hearing-alert-gap: 26px');
    expect(player).toContain('getPropertyValue("--hearing-alert-gap")');
  });
});
