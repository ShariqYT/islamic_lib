// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
vi.mock('../../desktop/src/lib/refreshRate', () => ({ useMonitorRefreshRate: () => 60 }));
vi.mock('./android-update-panel', () => ({ AndroidUpdatePanel: () => <div>Update panel</div> }));
import { SettingsPanel } from './settings-panel';
import { defaultMobileAppSettings } from './app-settings';
import { defaultPlayerPreferences } from './player-preferences';

it('keeps unrelated settings in separate, accessible sections', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  await act(async () => root.render(<SettingsPanel settings={defaultMobileAppSettings} theme="watermelon" player={defaultPlayerPreferences} signedIn={false} onSettings={() => {}} onTheme={() => {}} onPlayer={() => {}} onOpenAccount={() => {}} onOpenLibrary={() => {}} onReset={() => {}}/>));
  expect(host.textContent).toContain('Appearance & power'); expect(host.querySelector('.equalizer-panel')).toBeNull();
  await act(async () => [...host.querySelectorAll<HTMLButtonElement>('nav button')].find((button) => button.textContent === 'Playback')!.click());
  expect(host.querySelector('.equalizer-panel')).not.toBeNull(); expect(host.textContent).not.toContain('Dark atmospheres');
  await act(async () => [...host.querySelectorAll<HTMLButtonElement>('nav button')].find((button) => button.textContent === 'About & updates')!.click());
  expect(host.textContent).toContain('Update panel');
  await act(async () => root.unmount()); host.remove();
});

it('opens theme groups and preserves theme selection controls', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); const onTheme = vi.fn();
  await act(async () => root.render(<SettingsPanel settings={defaultMobileAppSettings} theme="watermelon" player={defaultPlayerPreferences} signedIn={false} onSettings={() => {}} onTheme={onTheme} onPlayer={() => {}} onOpenAccount={() => {}} onOpenLibrary={() => {}} onReset={() => {}}/>));
  const toggle = host.querySelector<HTMLButtonElement>('.settings-theme-toggle')!;
  expect(toggle.getAttribute('aria-expanded')).toBe('false'); expect(toggle.textContent).toContain('Watermelon');
  await act(async () => toggle.click()); expect(toggle.getAttribute('aria-expanded')).toBe('true');
  const selected = host.querySelector<HTMLButtonElement>('.settings-theme[aria-pressed=true]')!;
  await act(async () => selected.click()); expect(onTheme).toHaveBeenCalledWith('watermelon');
  await act(async () => toggle.click()); expect(host.querySelector('.settings-theme')).toBeNull();
  await act(async () => root.unmount()); host.remove();
});

it('keeps playback and crossfade controls functional', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); const onPlayer = vi.fn();
  const player = { ...defaultPlayerPreferences, crossfadeEnabled: true, crossfadeSeconds: 3 };
  await act(async () => root.render(<SettingsPanel settings={defaultMobileAppSettings} theme="watermelon" player={player} signedIn={false} onSettings={() => {}} onTheme={() => {}} onPlayer={onPlayer} onOpenAccount={() => {}} onOpenLibrary={() => {}} onReset={() => {}}/>));
  await act(async () => [...host.querySelectorAll<HTMLButtonElement>('nav button')].find((button) => button.textContent === 'Playback')!.click());
  const shuffle = [...host.querySelectorAll<HTMLButtonElement>('.settings-player-modes button')][0]!;
  await act(async () => shuffle.click()); expect(onPlayer).toHaveBeenCalledWith({ ...player, shuffle: !player.shuffle });
  const range = host.querySelector<HTMLInputElement>('.playback-crossfade-length input[type=range]')!;
  expect(range.min).toBe('1'); expect(range.max).toBe('12'); expect(range.value).toBe('3');
  const crossfade = host.querySelector<HTMLInputElement>('.playback-crossfade input[type=checkbox]')!;
  await act(async () => crossfade.click()); expect(onPlayer).toHaveBeenCalledWith({ ...player, crossfadeEnabled: false });
  await act(async () => root.unmount()); host.remove();
});

it('retains account, prayer and library actions', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); const onAccount = vi.fn(); const onLibrary = vi.fn(); const onSettings = vi.fn();
  await act(async () => root.render(<SettingsPanel settings={defaultMobileAppSettings} theme="watermelon" player={defaultPlayerPreferences} signedIn={false} onSettings={onSettings} onTheme={() => {}} onPlayer={() => {}} onOpenAccount={onAccount} onOpenLibrary={onLibrary} onReset={() => {}}/>));
  const open = async (label: string) => { await act(async () => [...host.querySelectorAll<HTMLButtonElement>('nav button')].find((button) => button.textContent === label)!.click()); };
  await open('Account & language'); await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Sign in')!.click()); expect(onAccount).toHaveBeenCalledOnce();
  await open('Prayer alerts'); await act(async () => host.querySelector<HTMLInputElement>('.settings-alert-control input')!.click()); expect(onSettings).toHaveBeenCalledWith({ ...defaultMobileAppSettings, prayerAlerts: !defaultMobileAppSettings.prayerAlerts });
  await open('Library'); await act(async () => host.querySelector<HTMLButtonElement>('.settings-library-link')!.click()); expect(onLibrary).toHaveBeenCalledOnce();
  await act(async () => root.unmount()); host.remove();
});
