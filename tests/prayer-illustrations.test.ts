import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { guidePostures } from '../lib/worship/prayer-illustrations';
import { buildRakahs, prayerGuides } from '../lib/worship/prayer-guides';

describe('prayer illustration sequence', () => {
  it('has bundled assets for every illustration and maps every generated step', () => {
    for (const guide of prayerGuides) for (const follower of [false, true]) {
      for (const unit of buildRakahs(guide, follower)) for (const step of unit.steps) {
        expect(guidePostures[step.name], `${guide.id}: ${step.name}`).toBeDefined();
        for (const posture of guidePostures[step.name]!) {
          expect(existsSync(`public/worship/prayer-guide/${posture.image}`)).toBe(true);
          expect(readFileSync(`public/worship/prayer-guide/${posture.image}`).equals(readFileSync(`apps/desktop/src/assets/prayer-guide/${posture.image}`))).toBe(true);
        }
      }
    }
  });
  it('places qunut only in the third Witr unit and finger cues only in sittings', () => {
    const witr = prayerGuides.find((g) => g.kind === 'Wajib')!;
    const units = buildRakahs(witr);
    expect(units.map((unit) => unit.steps.some((step) => step.name === 'Qunut'))).toEqual([false, false, true]);
    expect(units.map((unit) => unit.steps.some((step) => step.name === 'Tashahhud'))).toEqual([false, true, true]);
    expect(guidePostures['Tashahhud']?.map((p) => p.label)).toEqual(['La ilaha · raise', 'Illallah · lower']);
    expect(guidePostures['Qunut']).toHaveLength(2);
    expect(guidePostures['Taslim']).toHaveLength(2);
    expect(guidePostures['I‘tidal']?.[0]?.image).toBe('itidal.webp');
  });
});
