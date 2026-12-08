/**
 * Theme provider — atmosphere, accent, surface material and appearance mode,
 * persisted on device. Mirrors desktop stores/player.ts appearance fields
 * (theme / accent / surfaceMaterial / appearanceMode) with the same defaults:
 * theme watermelon · accent #ff7182 · material acrylic · mode system.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ALL_ACCENTS,
  ATMOSPHERES,
  DEFAULT_ACCENT,
  DEFAULT_APPEARANCE_MODE,
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  DEFAULT_MATERIAL,
  FONTS,
  atmosphereById,
  resolveMaterial,
  themeAccent,
  themeMode,
  type AppearanceMode,
  type ResolvedTheme,
  type SurfaceMaterial,
  type ThemeId,
  type ThemeMode,
} from './tokens';

const STORAGE_KEY = 'il.appearance.v2';

export type PowerMode = 'balanced' | 'power-saver';

interface PersistedAppearance {
  themeId: ThemeId;
  accent: string;
  material: SurfaceMaterial;
  appearanceMode: AppearanceMode;
  powerMode?: PowerMode;
}

interface ThemeContextValue {
  t: ResolvedTheme;
  ready: boolean;
  powerMode: PowerMode;
  setTheme: (id: ThemeId) => void;
  setAccent: (accent: string) => void;
  setMaterial: (material: SurfaceMaterial) => void;
  setAppearanceMode: (mode: AppearanceMode) => void;
  setPowerMode: (mode: PowerMode) => void;
  /** Dark/light pin: jump to the default atmosphere for that mode (desktop behaviour). */
  resetAppearance: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeId, setThemeId] = useState<ThemeId>(DEFAULT_DARK_THEME);
  const [accent, setAccentState] = useState(DEFAULT_ACCENT);
  const [material, setMaterialState] = useState<SurfaceMaterial>(DEFAULT_MATERIAL);
  const [appearanceMode, setAppearanceModeState] = useState<AppearanceMode>(DEFAULT_APPEARANCE_MODE);
  const [powerMode, setPowerModeState] = useState<PowerMode>('balanced');
  const [ready, setReady] = useState(false);

  // Hydrate once.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        const parsed = JSON.parse(raw) as Partial<PersistedAppearance>;
        if (parsed.themeId && ATMOSPHERES.some((a) => a.id === parsed.themeId)) {
          setThemeId(parsed.themeId);
        }
        if (typeof parsed.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accent)) {
          setAccentState(parsed.accent);
        }
        if (
          parsed.material &&
          ['soft', 'glass', 'acrylic', 'frost', 'clay', 'paper', 'prismatic', 'slate', 'walnut'].includes(
            parsed.material,
          )
        ) {
          setMaterialState(parsed.material);
        }
        if (parsed.appearanceMode === 'system' || parsed.appearanceMode === 'light' || parsed.appearanceMode === 'dark') {
          setAppearanceModeState(parsed.appearanceMode);
        }
        if (parsed.powerMode === 'balanced' || parsed.powerMode === 'power-saver') {
          setPowerModeState(parsed.powerMode);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(
    (next: Partial<PersistedAppearance>) => {
      AsyncStorage.getItem(STORAGE_KEY)
        .then((raw) => {
          const current = raw ? (JSON.parse(raw) as PersistedAppearance) : { themeId, accent, material, appearanceMode, powerMode };
          const merged = { ...current, ...next };
          return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        })
        .catch(() => {});
    },
    [themeId, accent, material, appearanceMode, powerMode],
  );

  // System mode forces the family default atmosphere, like desktop.
  const effectiveMode: ThemeMode =
    appearanceMode === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : appearanceMode;

  const setTheme = useCallback(
    (id: ThemeId) => {
      const nextAccent = themeAccent(id);
      setThemeId(id);
      setAccentState(nextAccent);
      setAppearanceModeState(themeMode(id));
      persist({ themeId: id, accent: nextAccent, appearanceMode: themeMode(id) });
    },
    [persist],
  );

  const setAccent = useCallback(
    (value: string) => {
      setAccentState(value);
      persist({ accent: value });
    },
    [persist],
  );

  const setMaterial = useCallback(
    (value: SurfaceMaterial) => {
      setMaterialState(value);
      persist({ material: value });
    },
    [persist],
  );

  const setAppearanceMode = useCallback(
    (mode: AppearanceMode) => {
      setAppearanceModeState(mode);
      const effective: ThemeMode =
        mode === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : mode;
      const nextTheme = themeMode(themeId) === effective ? themeId : effective === 'light' ? DEFAULT_LIGHT_THEME : DEFAULT_DARK_THEME;
      if (nextTheme !== themeId) {
        const nextAccent = themeAccent(nextTheme);
        setThemeId(nextTheme);
        setAccentState(nextAccent);
        persist({ appearanceMode: mode, themeId: nextTheme, accent: nextAccent });
      } else {
        persist({ appearanceMode: mode });
      }
    },
    [persist, systemScheme, themeId],
  );

  const setPowerMode = useCallback(
    (mode: PowerMode) => {
      setPowerModeState(mode);
      persist({ powerMode: mode });
    },
    [persist],
  );

  const resetAppearance = useCallback(() => {
    setThemeId(DEFAULT_DARK_THEME);
    setAccentState(DEFAULT_ACCENT);
    setMaterialState(DEFAULT_MATERIAL);
    setAppearanceModeState(DEFAULT_APPEARANCE_MODE);
    setPowerModeState('balanced');
    persist({
      themeId: DEFAULT_DARK_THEME,
      accent: DEFAULT_ACCENT,
      material: DEFAULT_MATERIAL,
      appearanceMode: DEFAULT_APPEARANCE_MODE,
      powerMode: 'balanced',
    });
  }, [persist]);

  const t = useMemo<ResolvedTheme>(() => {
    const atmosphere = atmosphereById(themeId);
    const surfaces = resolveMaterial(atmosphere, material, accent);
    const isDark = atmosphere.mode === 'dark';
    const hex = (h: string) => h;
    return {
      atmosphere,
      themeId,
      mode: atmosphere.mode,
      appearanceMode,
      accent,
      onAccent: '#ffffff',
      material,
      surface: surfaces.surface,
      surface2: surfaces.surface2,
      surface3: surfaces.surface3,
      bgElev: atmosphere.bgElev,
      bg: atmosphere.bg,
      text: atmosphere.text,
      text2: atmosphere.text2,
      text3: atmosphere.text3,
      line: `rgba(${hexA(hex(atmosphere.text))}, 0.09)`,
      lineStrong: `rgba(${hexA(hex(atmosphere.text))}, 0.17)`,
      accentSoft12: `rgba(${hexA(accent)}, 0.12)`,
      accentSoft20: `rgba(${hexA(accent)}, 0.20)`,
      accentGlow: `rgba(${hexA(accent)}, 0.42)`,
      danger: isDark ? '#e5a0a0' : '#b34747',
      fonts: FONTS,
      ambient: powerMode === 'power-saver' ? null : surfaces.ambient,
    };
  }, [themeId, accent, material, appearanceMode, powerMode]);

  const value = useMemo(
    () => ({ t, ready, powerMode, setTheme, setAccent, setMaterial, setAppearanceMode, setPowerMode, resetAppearance }),
    [t, ready, powerMode, setTheme, setAccent, setMaterial, setAppearanceMode, setPowerMode, resetAppearance],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function hexA(hex: string): string {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

export function useTheme(): ResolvedTheme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx.t;
}

export function useThemeActions() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useThemeActions must be used within ThemeProvider');
  return ctx;
}

export { ALL_ACCENTS };
