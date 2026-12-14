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
it('shows matching recordings without an empty pages group and can reveal more', async () => {
  const play = vi.fn();
  const tracks = Array.from({ length: 14 }, (_, i) => ({ id: `${i}`, name: `Nasheed ${i}`, title: `Nasheed ${i}`, artist: 'Voice' })) as import('./library').LocalRecording[];
  await act(async () => root.render(<CommandPalette open destinations={[{ id: 'home', label: 'Home' }]} tracks={tracks} onNavigate={() => {}} onClose={() => {}} onPlay={play}/>));
  const input = document.querySelector('input')!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'nasheed'); input.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(document.querySelectorAll('.command-page')).toHaveLength(0);
  expect(document.querySelectorAll('.command-recording')).toHaveLength(12);
  await act(async () => document.querySelector<HTMLButtonElement>('.command-more')!.click());
  expect(document.querySelectorAll('.command-recording')).toHaveLength(14);
  await act(async () => document.querySelector<HTMLButtonElement>('.command-recording')!.click());
  expect(play).toHaveBeenCalledWith(tracks[0]);
  await act(async () => document.querySelector<HTMLButtonElement>('.command-clear')!.click());
  expect(input.value).toBe(''); expect(document.activeElement).toBe(input);
});
