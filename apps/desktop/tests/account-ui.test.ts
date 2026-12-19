import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AccountPage } from '../src/pages/AccountPage';
import { usePlayer } from '../src/stores/player';
import * as api from '../src/services/api';
const mocks = vi.hoisted(() => ({ signIn: vi.fn(), signOut: vi.fn(), prefs: vi.fn(), setDigest: vi.fn(), notify: vi.fn(), open: vi.fn() }));
vi.mock('../src/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/api')>();
  return { ...actual, signInWithPassword: mocks.signIn, signOut: mocks.signOut, getEmailPreferences: mocks.prefs, setWeeklyDigest: mocks.setDigest, notify: mocks.notify };
});
vi.mock('../src/lib/openExternal', () => ({ openExternal: mocks.open }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const initial = usePlayer.getState(); let root: Root; let container: HTMLDivElement;
beforeEach(() => { mocks.signIn.mockReset(); mocks.signOut.mockReset().mockResolvedValue(undefined); mocks.prefs.mockReset().mockResolvedValue({ weeklyDigest: false }); mocks.setDigest.mockReset().mockResolvedValue(undefined); mocks.notify.mockReset(); mocks.open.mockReset(); });
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); usePlayer.setState(initial, true); vi.restoreAllMocks(); });
async function mount() { container = document.createElement('div'); document.body.appendChild(container); await act(async () => { root = createRoot(container); root.render(React.createElement(AccountPage)); }); }
function inputValue(input: HTMLInputElement, value: string) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); }
async function click(label: string) { const button = [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label); expect(button, label).toBeTruthy(); await act(async () => button!.click()); }
async function submit() { await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))); }
describe('account experience', () => {
  it('shows sign-in, password visibility, errors and safe website actions', async () => {
    usePlayer.setState({ signedInEmail: null }); mocks.signIn.mockRejectedValueOnce(new Error('Check your credentials.'));
    await mount(); expect(container.textContent).toContain('Local recordings remain available');
    const email = container.querySelector<HTMLInputElement>('input[type=email]')!; const password = container.querySelector<HTMLInputElement>('input[autocomplete=current-password]')!;
    await act(async () => { inputValue(email, 'user@example.com'); inputValue(password, 'wrong'); });
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Show password"]')!.click()); expect(password.type).toBe('text');
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Hide password"]')!.click()); expect(password.type).toBe('password');
    await submit(); expect(mocks.signIn).toHaveBeenCalledWith('user@example.com', 'wrong'); expect(container.querySelector('[role=alert]')?.textContent).toContain('Check your credentials');
    await act(async () => inputValue(password, 'updated')); expect(container.querySelector('[role=alert]')).toBeNull();
    await act(async () => [...container.querySelectorAll('a')].find((a) => a.textContent?.includes('Create account'))!.click());
    expect(mocks.open).toHaveBeenCalledWith(api.absoluteUrl('/register'));
  });
  it('signs in, switches tabs with the keyboard, and signs out to the initial view', async () => {
    usePlayer.setState({ signedInEmail: null, accountName: '', unreadNotifications: 2 }); mocks.signIn.mockResolvedValue(undefined);
    await mount();
    await act(async () => { inputValue(container.querySelector<HTMLInputElement>('input[type=email]')!, 'user@example.com'); inputValue(container.querySelector<HTMLInputElement>('input[type=password]')!, 'password'); });
    await submit(); expect(usePlayer.getState().signedInEmail).toBe('user@example.com');
    expect(container.querySelector('.account-identity-hero')?.textContent).toContain('user@example.com');
    // A previous account's unread count must not leak into a new sign-in.
    expect(usePlayer.getState().unreadNotifications).toBe(0);
    expect(container.querySelector('#account-tab-notifications')?.textContent).not.toContain('2');
    const tabs = container.querySelector<HTMLElement>('[role=tablist]')!;
    await act(async () => tabs.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })));
    expect(container.querySelector('#account-tab-support')?.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe('account-tab-support');
    expect(container.querySelector('#account-panel-support')).toBeTruthy();
    await act(async () => tabs.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })));
    await click('Sign out'); expect(mocks.signOut).toHaveBeenCalledOnce(); expect(usePlayer.getState().signedInEmail).toBeNull();
    expect(container.querySelector('input[autocomplete=current-password]')?.getAttribute('type')).toBe('password');
  });
  it('does not pretend a failed preference save succeeded', async () => {
    usePlayer.setState({ signedInEmail: 'user@example.com', accountName: 'User' }); mocks.setDigest.mockRejectedValueOnce(new Error('offline'));
    await mount(); const toggle = container.querySelector<HTMLButtonElement>('[aria-label="Weekly digest email"]')!;
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    await act(async () => toggle.click()); expect(mocks.setDigest).toHaveBeenCalledWith(true);
    expect(toggle.getAttribute('aria-checked')).toBe('false'); expect(mocks.notify).toHaveBeenCalledWith('Could not save email preferences.');
  });
  it('disables the preference when it could not be loaded', async () => {
    usePlayer.setState({ signedInEmail: 'user@example.com', accountName: '' }); mocks.prefs.mockRejectedValueOnce(new Error('offline'));
    await mount(); expect(container.textContent).toContain('Email preferences could not be loaded.');
    expect(container.querySelector<HTMLButtonElement>('[aria-label="Weekly digest email"]')?.disabled).toBe(true);
    mocks.prefs.mockResolvedValueOnce({ weeklyDigest: true }); await click('Retry email preferences');
    expect(container.querySelector('[aria-label="Weekly digest email"]')?.getAttribute('aria-checked')).toBe('true');
  });
});
