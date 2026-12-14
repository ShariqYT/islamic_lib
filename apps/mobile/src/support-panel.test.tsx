// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { SupportPanel } from './support-panel';
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
let root: ReturnType<typeof createRoot>;
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; vi.clearAllMocks(); });
it('validates and submits feedback while retaining optional email behavior', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!); invoke.mockResolvedValueOnce(undefined);
  await act(async () => root.render(<SupportPanel/>));
  const textarea = document.querySelector('textarea')!; const button = document.querySelector<HTMLButtonElement>('button[type=submit]')!;
  expect(button.disabled).toBe(true);
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, 'Something went wrong'); textarea.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(button.disabled).toBe(false); expect(document.body.textContent).toContain('20 / 2000');
  await act(async () => document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(invoke).toHaveBeenCalledWith('send_feedback', { kind: 'OTHER', message: 'Something went wrong', email: null });
  expect(document.querySelector('[role=status]')?.textContent).toContain('feedback was sent');
});
