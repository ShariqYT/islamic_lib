// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { MessageCard } from './message-card';

it('announces an actionable message and runs its recovery action', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); document.body.appendChild(container);
  const root = createRoot(container); const retry = vi.fn();
  await act(async () => root.render(<MessageCard title="Couldn’t load" action={<button onClick={retry}>Try again</button>}>Check your connection.</MessageCard>));
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('Check your connection.');
  await act(async () => container.querySelector('button')!.click());
  expect(retry).toHaveBeenCalledOnce();
  await act(async () => root.unmount()); container.remove();
});
