// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QuranLibraryTools, readLastRead, saveLastRead } from './quran-tools';
import { AccountReminders } from './account-reminders';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>'; localStorage.clear(); invoke.mockReset();
  root = createRoot(document.getElementById('root')!);
});
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; });

describe('desktop parity additions', () => {
  it('stores and validates the last Quran reading location', () => {
    expect(readLastRead()).toBeNull();
    saveLastRead(2, 42); expect(readLastRead()).toEqual({ surah: 2, verse: 42 });
    localStorage.setItem('islamiclib-mobile-last-read-v1', JSON.stringify({ surah: 115, verse: 1 }));
    expect(readLastRead()).toBeNull();
  });
  it('offers cancellation for an existing reading plan', async () => {
    const cancel = vi.fn();
    await act(async () => root.render(<QuranLibraryTools state={{ bookmarks: [], plan: { days: 7, startDate: '2026-01-01', done: [], createdAt: 1 } }} storageError={false} onOpen={() => {}} onStartPlan={() => {}} onToggleDay={() => {}} onCancelPlan={cancel}/>));
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Cancel plan')!;
    await act(async () => button.click()); expect(cancel).toHaveBeenCalledOnce();
  });
  it('loads account reminders only when opened and toggles an account reminder', async () => {
    invoke.mockResolvedValue({ items: [{ id: '0123456789abcdef01234567', title: 'Read', time: '06:00', kind: 'QURAN', enabled: true }] });
    await act(async () => root.render(<AccountReminders/>));
    expect(invoke).not.toHaveBeenCalled();
    await act(async () => document.querySelector<HTMLButtonElement>('.wide-action')!.click());
    expect(invoke).toHaveBeenCalledWith('account_reminders', { action: 'list', id: null, data: null });
    const toggle = [...document.querySelectorAll('button')].find((item) => item.textContent === 'Disable')!;
    await act(async () => toggle.click());
    expect(invoke).toHaveBeenCalledWith('account_reminders', { action: 'toggle', id: '0123456789abcdef01234567', data: { enabled: false } });
  });
});
