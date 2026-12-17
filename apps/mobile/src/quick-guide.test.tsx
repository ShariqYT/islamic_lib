// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QuickGuide } from './quick-guide';

let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div class="app"><button id="opener">Open</button><div data-tour="navigation"></div><div data-tour="catalog-search"></div><div data-tour="add-audio"></div><div data-tour="nav-quran"></div><div data-tour="location"></div><div data-tour="support"></div><div id="root"></div></div>';
  root = createRoot(document.getElementById('root')!);
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{ top: 100, left: 20, width: 180, height: 48, right: 200, bottom: 148 }] as unknown as DOMRectList);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 100, left: 20, width: 180, height: 48, right: 200, bottom: 148, x: 20, y: 100, toJSON() {} });
});
afterEach(async () => { await act(async () => root.unmount()); vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('spotlight tour', () => {
  it('highlights landmarks, navigates through the tour and restores the app on close', async () => {
    const onNavigate = vi.fn(), onClose = vi.fn();
    document.getElementById('opener')!.focus();
    await act(async () => root.render(<QuickGuide open onClose={onClose} onNavigate={onNavigate}/>));
    expect(onNavigate).toHaveBeenCalledWith('home');
    expect(document.querySelector<HTMLElement>('.app')!.inert).toBe(true);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 180)); });
    expect(document.querySelector('.mobile-tour-spotlight')).not.toBeNull();
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-label')).toContain('step 1 of 6');
    const button = (label: string) => [...dialog.querySelectorAll('button')].find((item) => item.textContent?.trim().startsWith(label))!;
    await act(async () => button('Next').click());
    expect(onNavigate).toHaveBeenLastCalledWith('discover');
    expect(dialog.getAttribute('aria-label')).toContain('step 2 of 6');
    await act(async () => button('Back').click());
    expect(onNavigate).toHaveBeenLastCalledWith('home');
    await act(async () => button('Skip tour').click());
    expect(onClose).toHaveBeenCalledOnce();
    await act(async () => root.render(<QuickGuide open={false} onClose={onClose} onNavigate={onNavigate}/>));
    expect(Boolean(document.querySelector<HTMLElement>('.app')!.inert)).toBe(false);
    expect(document.activeElement?.id).toBe('opener');
  });
  it('supports arrow navigation and Escape', async () => {
    const onNavigate = vi.fn(), onClose = vi.fn();
    await act(async () => root.render(<QuickGuide open onClose={onClose} onNavigate={onNavigate}/>));
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(onNavigate).toHaveBeenLastCalledWith('discover');
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
