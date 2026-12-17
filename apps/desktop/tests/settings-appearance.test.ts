import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Pages } from '../src/pages/Pages';
import { usePlayer } from '../src/stores/player';
import { effectiveRenderProfile } from '../src/lib/renderProfile';
import { surfaceMaterials, themes, themeAccent, themeMode } from '../src/lib/themes';
import { readFileSync } from 'node:fs';
vi.mock('../src/services/updater', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/updater')>();
  return { ...actual, getLastUpdateCheck: () => null, checkForAppUpdates: vi.fn().mockRejectedValue(new Error('offline')) };
});
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeAll(() => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
});
const initial = usePlayer.getState(); let root: Root; let container: HTMLDivElement;
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); usePlayer.setState(initial, true); vi.restoreAllMocks(); });
async function mount() { container = document.createElement('div'); document.body.appendChild(container); await act(async () => { root = createRoot(container); root.render(React.createElement(Pages, { onImportFolder: vi.fn() })); }); }
async function click(label: string) { const button = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label); expect(button, label).toBeTruthy(); await act(async () => button!.click()); }

describe('rendering profiles', () => {
  it('caps balanced cost without changing selected preferences', () => {
    expect(effectiveRenderProfile('balanced', 'high', 144, 144, 2)).toEqual({ fps: 60, pixelRatio: 1.25, quality: 'balanced' });
    expect(effectiveRenderProfile('performance', 'high', 144, 144, 3)).toEqual({ fps: 144, pixelRatio: 2, quality: 'high' });
    expect(effectiveRenderProfile('power-saver', 'high', 'auto', 144, 2)).toEqual({ fps: 0, pixelRatio: 1, quality: 'efficient' });
    expect(effectiveRenderProfile('performance', 'high', 144, 75, 1).fps).toBe(75);
    expect(effectiveRenderProfile('balanced', 'high', 144, 50, 1).fps).toBe(50);
    expect(effectiveRenderProfile('balanced', 'efficient', 30, 144, 1)).toEqual({ fps: 30, pixelRatio: 1, quality: 'efficient' });
  });
  it('keeps secondary theme text readable on each palette surface', () => {
    const css = readFileSync('apps/desktop/src/styles.css', 'utf8');
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const luminance = (values: number[]) => values.map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index]!, 0);
    for (const theme of themes) {
      const block = css.match(new RegExp(`:root\\[data-theme="${theme.id}"\\] \\{([^}]+)\\}`))![1]!;
      const color = (token: string) => rgb(block.match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`))![1]!);
      const surface = color('--surface'), text = color('--text'), secondary = color('--text-2');
      const muted = secondary.map((value, index) => theme.mode === 'dark' ? value * .8 + surface[index]! * .2 : value * .9 + text[index]! * .1);
      const [low, high] = [luminance(surface), luminance(muted)].sort((a, b) => a - b);
      expect((high! + .05) / (low! + .05), theme.id).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('has palette tokens and palette-aware finish tokens for every theme and material', () => {
    const css = readFileSync('apps/desktop/src/styles.css', 'utf8');
    expect(themes).toHaveLength(16); expect(surfaceMaterials).toHaveLength(9);
    for (const theme of themes) {
      const match = css.match(new RegExp(`:root\\[data-theme="${theme.id}"\\] \\{([^}]+)\\}`));
      expect(match, theme.id).toBeTruthy();
      for (const token of ['--bg:', '--surface:', '--text:', '--text-2:', '--text-3:']) expect(match![1]).toContain(token);
      expect(themeMode(theme.id)).toBe(theme.mode); expect(themeAccent(theme.id)).toBe(theme.accent);
    }
    for (const material of surfaceMaterials) {
      expect(css).toContain(`:root[data-material="${material.id}"] { --finish-bg:`);
    }
    // Material surface tokens must match theme selector specificity.
    for (const id of ['glass', 'acrylic', 'frost', 'paper', 'prismatic', 'slate', 'walnut']) {
      expect(css).toContain(`:root[data-material="${id}"] {\n  --surface:`);
    }
    expect(css).toContain('background:var(--palette-surface, var(--bg-elev)) !important');
    // The sticky wrapper must not paint a full-width strip, and the shared
    // modal layer must not blur the entire application behind search.
    expect(css).toMatch(/\.settings-shell \.settings-topbar \{\s*width:max-content;[\s\S]*?background:transparent;/);
    expect(css).toContain('.shared-modal-blur { backdrop-filter:none; -webkit-backdrop-filter:none; }');
    expect(css).toContain('.about-layout { display:flex; align-items:flex-start; }');
    expect(css).toContain('.about-layout > .about-developer { flex:.7 1 250px; min-width:0; align-self:flex-start; height:auto; }');
    expect(css).toContain('.about-developer-links { margin-top:0; }');
  });
});
describe('settings', () => {
  it('changes atmosphere and material, preserves FPS choice and confirms resets', async () => {
    usePlayer.setState({ page: 'settings', powerMode: 'power-saver', theme: 'ocean', appearanceMode: 'dark', accent: '#79c8ee', surfaceMaterial: 'glass', visualizerFps: 144, visualizerQuality: 'high', equalizerEnabled: false });
    await mount();
    expect(usePlayer.getState().visualizerFps).toBe(144);
    expect(container.querySelector('.appearance-summary')?.textContent).toContain('Ocean');
    await click('PaperWarm archival stock');
    expect(usePlayer.getState().theme).toBe('paper'); expect(usePlayer.getState().appearanceMode).toBe('light'); expect(usePlayer.getState().accent).toBe(themeAccent('paper'));
    const material = [...container.querySelectorAll<HTMLButtonElement>('.material-grid button')].find((button) => button.textContent?.includes('Walnut'))!;
    await act(async () => material.click()); expect(usePlayer.getState().surfaceMaterial).toBe('walnut');
    await click('Balanced'); expect(usePlayer.getState().powerMode).toBe('balanced'); expect(usePlayer.getState().visualizerFps).toBe(144); expect(usePlayer.getState().visualizerQuality).toBe('high');
    await click('Reset defaults'); expect(usePlayer.getState().theme).toBe('paper');
    await click('Cancel'); expect(usePlayer.getState().theme).toBe('paper');
    await click('Reset defaults'); await click('Restore defaults');
    expect(usePlayer.getState().theme).toBe('watermelon'); expect(usePlayer.getState().equalizerEnabled).toBe(true); expect(usePlayer.getState().visualizerFps).toBe('auto');
  });
  it('groups playback, account, prayer and library settings and keeps their actions functional', async () => {
    const track = { id: 'local', title: 'Local', reciter: 'On this device', album: 'Local files', duration: 60, palette: 'blue', mark: 'L' } as const;
    usePlayer.setState({ page: 'settings', powerMode: 'power-saver', tracks: [track], folders: ['/music'], addedFiles: ['/music/song.mp3'], downloads: {}, signedInEmail: null, prayerAlerts: false, prayerPlaceId: 'varanasi', prayerCustom: null, prayerMethod: 'Karachi', prayerMadhab: 'hanafi', uiLanguage: 'en', crossfade: { enabled: false, seconds: 4 }, equalizerEnabled: true });
    await mount();
    for (const section of ['about', 'appearance', 'sound', 'account', 'worship', 'local']) expect(container.querySelector(`[data-settings-section="${section}"]`), section).toBeTruthy();
    expect(container.querySelector('.about-hero h2')?.textContent).toContain('mindful listening');
    expect(container.querySelector('#settings-developer-title')?.textContent).toBe('Mohammad Shariq');
    expect([...container.querySelectorAll<HTMLAnchorElement>('.about-developer-links a')].map((link) => link.getAttribute('href'))).toEqual(['https://github.com/ShariqYT', 'https://www.linkedin.com/in/mohd-shariq-sheikh/', 'https://shariqmohammad.vercel.app']);
    expect(container.querySelector('.update-settings-facts')?.textContent).toContain('INSTALLED');
    expect(container.querySelector('[data-settings-section="sound"]')?.textContent).toContain('Equalizer');
    expect(container.querySelector('[data-settings-section="sound"]')?.textContent).toContain('Playback');
    expect(container.querySelector('[data-settings-section="local"] .settings-local-stats')?.textContent).toContain('1local recordings');
    const crossfade = container.querySelector<HTMLButtonElement>('[aria-label="Crossfade"]')!;
    await act(async () => crossfade.click()); expect(usePlayer.getState().crossfade.enabled).toBe(true);
    expect(container.querySelector('[aria-label="Crossfade seconds"]')).toBeTruthy();
    const eq = container.querySelector<HTMLButtonElement>('[aria-label="Equalizer enabled"]')!;
    await act(async () => eq.click()); expect(usePlayer.getState().equalizerEnabled).toBe(false);
    const prayer = container.querySelector<HTMLButtonElement>('[aria-label="Prayer-time alerts"]')!;
    expect(container.querySelector('[data-settings-section="worship"]')?.textContent).toContain('Varanasi');
    expect(container.querySelector('[data-settings-section="worship"]')?.textContent).toContain('only while the app is open');
    await act(async () => prayer.click()); expect(usePlayer.getState().prayerAlerts).toBe(true);
    const languages = container.querySelector<HTMLElement>('[aria-label="Interface language"]')!;
    const en = [...languages.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.querySelector('[lang="en"]')?.textContent === 'English')!;
    en.focus(); await act(async () => en.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(usePlayer.getState().uiLanguage).toBe('ur');
    await click('Folders & files'); expect(usePlayer.getState().page).toBe('folders');
  });
  it('uses section navigation rather than inaccessible tabs and updates active state on click', async () => {
    usePlayer.setState({ page: 'settings', powerMode: 'power-saver' }); await mount();
    expect(container.querySelector('nav[aria-label="Settings sections"]')).toBeTruthy();
    const target = container.querySelector<HTMLElement>('[data-settings-section="sound"]')!;
    await click('Sound & playback'); expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
    expect([...container.querySelectorAll('nav button')].find((button) => button.textContent?.includes('Sound & playback'))?.getAttribute('aria-current')).toBe('location');
  });
});
