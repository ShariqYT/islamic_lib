// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { shouldShowWelcome, WELCOME_KEY, Welcome } from './welcome';

describe('first-run welcome', () => {
  it('shows for new users but does not interrupt existing users', () => {
    const storage = { getItem: (key: string) => key === WELCOME_KEY ? '1' : null };
    expect(shouldShowWelcome({ getItem: () => null })).toBe(true);
    expect(shouldShowWelcome(storage)).toBe(false);
    expect(shouldShowWelcome({ getItem: (key) => key.includes('guide-complete') ? '1' : null })).toBe(false);
    expect(shouldShowWelcome({ getItem: () => { throw Error('unavailable'); } })).toBe(true);
  });
  it('offers tour, login, skip and support with clear optional permissions', async () => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    document.body.innerHTML = '<div class="app"><div id="root"></div></div>';
    const root = createRoot(document.getElementById('root')!);
    const onTour = vi.fn(), onLogin = vi.fn(), onSkip = vi.fn(), onSupport = vi.fn();
    await act(async () => root.render(<Welcome open onTour={onTour} onLogin={onLogin} onSkip={onSkip} onSupport={onSupport}/>));
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Permissions are requested only');
    expect(document.querySelector<HTMLElement>('.app')!.inert).toBe(true);
    for (const [label, callback] of [['Take a guided tour', onTour], ['Log in', onLogin], ['Skip for now', onSkip], ['Support', onSupport]] as const) {
      const button = [...dialog.querySelectorAll('button')].find((item) => item.textContent?.includes(label));
      expect(button).toBeTruthy();
      await act(async () => button!.click());
      expect(callback).toHaveBeenCalledOnce();
    }
    await act(async () => root.unmount());
    expect(Boolean(document.querySelector<HTMLElement>('.app')!.inert)).toBe(false);
    document.body.innerHTML = '';
  });
});
