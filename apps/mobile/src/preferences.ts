import { quranReciters, quranTranslationLanguages, type QuranReciterId, type QuranTranslationCode } from '../../desktop/src/services/quran';
import { themes } from '../../desktop/src/lib/themes';
import type { ThemeId } from '../../desktop/src/types';
import { prayerPlaces, prayerMethods, type PrayerMethodId, type AsrMadhab } from '../../desktop/src/services/worship';

const KEY = 'islamiclib-mobile-preferences-v1';
export type Preferences = { city: string; translation: QuranTranslationCode; reciter: QuranReciterId; theme: ThemeId; prayerMethod: PrayerMethodId | 'city'; madhab: AsrMadhab };
export function readPreferences(): Preferences {
  const defaults: Preferences = { city: prayerPlaces[0]!.id, translation: 'en', reciter: 'ar.alafasy', theme: 'watermelon', prayerMethod: 'MuslimWorldLeague', madhab: 'hanafi' };
  try {
    const value: Partial<Preferences> = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      city: prayerPlaces.some((item) => item.id === value.city) ? value.city! : defaults.city,
      translation: quranTranslationLanguages.some((item) => item.code === value.translation) ? value.translation! : defaults.translation,
      reciter: quranReciters.some((item) => item.id === value.reciter) ? value.reciter! : defaults.reciter,
      theme: themes.some((item) => item.id === value.theme) ? value.theme! : defaults.theme,
      prayerMethod: value.prayerMethod === 'city' || prayerMethods.some((item) => item.id === value.prayerMethod) ? value.prayerMethod! : defaults.prayerMethod,
      madhab: value.madhab === 'shafi' ? 'shafi' : 'hanafi',
    };
  } catch { return defaults; }
}
export function savePreferences(value: Preferences): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; }
}
