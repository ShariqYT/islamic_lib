// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
import { AccountFavorites } from './account-favorites';
import { AccountPlaylists } from './account-playlists';

it('shows server totals only after loading, not the number on one page', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  invoke.mockImplementation((command: string) => Promise.resolve(command === 'account_favorites' ? { items: [], pages: 2, total: 62 } : { items: [], pages: 2, total: 28 }));
  await act(async () => root.render(<><AccountFavorites onPlay={() => {}} version={0}/><AccountPlaylists onPlay={() => {}} addTrack={null}/></>));
  const buttons = host.querySelectorAll<HTMLButtonElement>('.wide-action');
  expect(buttons[0]!.textContent).not.toContain('62'); expect(buttons[1]!.textContent).not.toContain('28');
  await act(async () => { buttons[0]!.click(); buttons[1]!.click(); });
  expect(buttons[0]!.textContent).toContain('62'); expect(buttons[1]!.textContent).toContain('28');
  await act(async () => root.unmount()); host.remove();
});

it('keeps single-page empty results uncluttered and exposes expandable state', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  invoke.mockResolvedValue({ items: [], pages: 1 });
  await act(async () => root.render(<><AccountFavorites onPlay={() => {}} version={0}/><AccountPlaylists onPlay={() => {}} addTrack={null}/></>));
  const buttons = host.querySelectorAll<HTMLButtonElement>('.wide-action');
  expect(buttons[0]!.getAttribute('aria-expanded')).toBe('false');
  await act(async () => { buttons[0]!.click(); buttons[1]!.click(); });
  expect(buttons[0]!.getAttribute('aria-expanded')).toBe('true');
  expect(host.querySelectorAll('.discovery-tabs')).toHaveLength(0);
  expect(host.textContent).toContain('No favorites on this page.');
  await act(async () => root.unmount()); host.remove();
});
