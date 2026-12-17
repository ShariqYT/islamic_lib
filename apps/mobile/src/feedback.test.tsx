// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FeedbackHost, confirmAction, notify, promptAction } from './feedback';

let root: ReturnType<typeof createRoot>;
beforeEach(() => { (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true; document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!); });
afterEach(async () => { await act(async () => root.unmount()); vi.restoreAllMocks(); });
it('announces and dismisses messages', async () => {
  await act(async () => root.render(<FeedbackHost hasPlayer={false} expanded={false}/>));
  await act(async () => notify('Added to queue.'));
  expect(document.querySelector('[role="status"]')?.textContent).toContain('Added to queue.');
  await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Dismiss message"]')!.click());
  await vi.waitFor(() => expect(document.querySelector('[role="status"]')).toBeNull());
});
it('returns confirmation only after the user accepts and cancels on back', async () => {
  await act(async () => root.render(<FeedbackHost hasPlayer={false} expanded={false}/>));
  let result!: Promise<boolean>;
  await act(async () => { result = confirmAction('Delete the playlist?'); });
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Delete the playlist?');
  await act(async () => document.querySelector<HTMLButtonElement>('.feedback-confirm')!.click());
  expect(await result).toBe(true);
  await act(async () => { result = confirmAction('Delete again?'); });
  const event = new Event('islamiclib-back', { cancelable: true });
  await act(async () => { window.dispatchEvent(event); });
  expect(event.defaultPrevented).toBe(true);
  expect(await result).toBe(false);
});
it('returns edited text and does not accept a dismissed prompt', async () => {
  await act(async () => root.render(<FeedbackHost hasPlayer={false} expanded={false}/>));
  let result!: Promise<string | null>;
  await act(async () => { result = promptAction('Rename playlist', 'Existing'); });
  await act(async () => document.querySelector<HTMLButtonElement>('.feedback-confirm')!.click());
  expect(await result).toBe('Existing');
  await act(async () => { result = promptAction('Rename playlist', 'Existing'); });
  await act(async () => document.querySelector<HTMLButtonElement>('.feedback-dialog-actions button')!.click());
  expect(await result).toBeNull();
});
it('offers go to top after scrolling and scrolls the active surface', async () => {
  await act(async () => root.render(<FeedbackHost hasPlayer={false} expanded={false}/>));
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 700 });
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  await act(async () => window.dispatchEvent(new Event('scroll')));
  await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Go to top"]')!.click());
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
});
