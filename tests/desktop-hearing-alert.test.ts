import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isHighHearingRisk } from '../apps/desktop/src/lib/hearingProtection';

const read = (path: string) => readFileSync(`apps/desktop/src/${path}`, 'utf8');
const alert = read('components/HearingProtection.tsx');
const hearing = read('lib/hearingProtection.ts');
const css = read('styles.css');

describe('desktop hearing protection', () => {
  it('warns for high system output or when system volume cannot be read', () => {
    expect(isHighHearingRisk(50, 100)).toBe(false);
    expect(isHighHearingRisk(51, 79)).toBe(false);
    expect(isHighHearingRisk(51, 80)).toBe(true);
    expect(isHighHearingRisk(51, null)).toBe(true);
    expect(hearing).toContain('cachedSystemVolume: number | null = null');
    expect(hearing).toContain('if (!isNativeDesktop) return null');
    expect(alert).toContain('systemVolume === null ? "Your player volume is high."');
  });
  it('shares one alert across every player volume slider', () => {
    for (const file of ['components/BottomPlayer.tsx', 'components/NowPlayingDeck.tsx', 'components/MiniPlayerPiP.tsx', 'pages/Pages.tsx']) {
      expect(read(file)).toContain('data-hearing-volume=');
      expect(read(file)).toContain('<HearingVolumeIcon');
      expect(read(file)).not.toContain('useHearingProtection()');
    }
    expect(read('main.tsx')).toContain('<HearingProtectionProvider>');
    expect(alert).toContain('useHearingProtection()');
    expect(alert).toContain('lastAnchor.current');
    expect(alert).toContain('find(visibleAnchor)');
    expect(alert).toContain('MutationObserver(selectAnchor)');
  });
  it('anchors to the active glyph and retains motion preferences and actions', () => {
    expect(alert).toContain('[data-hearing-icon]');
    expect(alert).toContain('surface.style.transformOrigin = `${x}px ${y}px`');
    expect(alert).toContain('window.innerWidth - width - 12');
    expect(alert).toContain('!!reducedMotion || powerSaver');
    expect(alert).toContain('focusSlider(); dismissWarning();');
    expect(alert).toContain('focusSlider(); lowerToSafeVolume();');
    expect(alert).toContain('Set player to 50%');
    expect(css).toContain('.ear-warning-popover.ear-warning-portal');
  });
});
