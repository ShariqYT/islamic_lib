// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
const reduced = vi.hoisted(() => ({ value: false }));
vi.mock('framer-motion', () => ({
  useReducedMotion: () => reduced.value,
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: { span: ({ children, custom }: { children: React.ReactNode; custom: number }) => <span data-direction={custom}>{children}</span> },
}));
import { AnimatedNumber } from './animated-number';

it('moves in the direction of the change and exposes only the current value to assistive tech', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  await act(async () => root.render(<AnimatedNumber value={3}/>));
  await act(async () => root.render(<AnimatedNumber value={4}/>));
  expect(host.querySelector('[data-direction]')?.getAttribute('data-direction')).toBe('1');
  expect(host.querySelector('.animated-number-sr')?.textContent).toBe('4');
  expect(host.querySelector('.animated-number-stack')?.getAttribute('aria-hidden')).toBe('true');
  await act(async () => root.render(<AnimatedNumber value={2}/>));
  expect(host.querySelector('[data-direction]')?.getAttribute('data-direction')).toBe('-1');
  document.documentElement.dataset.power = 'power-saver';
  await act(async () => root.render(<AnimatedNumber value={1}/>));
  expect(host.querySelector('[data-direction]')).toBeNull();
  expect(host.querySelector('.animated-number-sr')?.textContent).toBe('1');
  delete document.documentElement.dataset.power; await act(async () => root.unmount()); host.remove();
});
