import { themeAccent, surfaceMaterials } from '../../desktop/src/lib/themes';
import type { AppearanceMode, PowerMode, SurfaceMaterial, ThemeId, UiLanguage } from '../../desktop/src/types';

const KEY = 'islamiclib-mobile-app-settings-v1';
export type MobileAppSettings = {
  appearanceMode: AppearanceMode;
  accent: string;
  surfaceMaterial: SurfaceMaterial;
  powerMode: PowerMode;
  language: UiLanguage;
  prayerAlerts: boolean;
};

export const defaultMobileAppSettings: MobileAppSettings = {
  appearanceMode: 'system', accent: '#ff7182', surfaceMaterial: 'acrylic',
  powerMode: 'balanced', language: 'en', prayerAlerts: true,
};

export function readMobileAppSettings(theme: ThemeId): MobileAppSettings {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<MobileAppSettings>;
    return {
      appearanceMode: value.appearanceMode === 'light' || value.appearanceMode === 'dark' ? value.appearanceMode : 'system',
      accent: typeof value.accent === 'string' && /^#[\da-f]{6}$/i.test(value.accent) ? value.accent : themeAccent(theme),
      surfaceMaterial: surfaceMaterials.some((item) => item.id === value.surfaceMaterial) ? value.surfaceMaterial! : 'acrylic',
      powerMode: value.powerMode === 'power-saver' || value.powerMode === 'performance' ? value.powerMode : 'balanced',
      language: value.language === 'ur' || value.language === 'ar' ? value.language : 'en',
      prayerAlerts: typeof value.prayerAlerts === 'boolean' ? value.prayerAlerts : true,
    };
  } catch { return { ...defaultMobileAppSettings, accent: themeAccent(theme) }; }
}

export function saveMobileAppSettings(value: MobileAppSettings): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; }
}
