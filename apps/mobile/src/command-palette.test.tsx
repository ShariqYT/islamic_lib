// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CommandPalette } from './command-palette';
let root: ReturnType<typeof createRoot>;
beforeEach(() => { (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true; document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!); });
afterEach(async () => { await act(async () => root.unmount()); });
it('searches and opens a destination', async () => {
  const navigate = vi.fn();
  await act(async () => root.render(<CommandPalette open destinations={[{ id: 'quran', label: 'Quran' }]} tracks={[]} onNavigate={navigate} onClose={() => {}} onPlay={() => {}}/>));
  await act(async () => [...document.querySelectorAll('button')].find((button) => button.textContent === 'Quran')!.click());
  expect(navigate).toHaveBeenCalledWith('quran');
});
