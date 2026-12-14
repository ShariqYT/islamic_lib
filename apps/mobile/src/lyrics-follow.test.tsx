// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { LyricsPanel } from './lyrics-panel';
it('tracks timed lines, seeks on tap and respects manual scrolling', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const scrollTo = vi.fn(); Object.defineProperty(HTMLElement.prototype, 'scrollTo', { value: scrollTo, configurable: true });
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); const seek = vi.fn();
  const props = { powerMode: 'balanced' as const, onSeek: seek, onRetry: () => {}, catalogLyrics: { lines: [{startMs: 1000, text: 'First'}, {startMs: 4000, text: 'Second'}, {startMs: 8000, text: 'Third'}] } };
  await act(async () => root.render(<LyricsPanel {...props} elapsed={2}/>));
  expect(host.querySelector('[aria-current=time]')?.textContent).toBe('First'); expect(scrollTo).toHaveBeenCalled();
  await act(async () => host.querySelectorAll<HTMLButtonElement>('.lyric-seek')[1]!.click()); expect(seek).toHaveBeenCalledWith(4);
  await act(async () => host.querySelector('.lyrics-lines')!.dispatchEvent(new Event('wheel', { bubbles: true })));
  scrollTo.mockClear(); await act(async () => root.render(<LyricsPanel {...props} elapsed={5}/>));
  expect(host.querySelector('[aria-current=time]')?.textContent).toBe('Second'); expect(scrollTo).not.toHaveBeenCalled();
  await act(async () => root.unmount()); host.remove(); delete (HTMLElement.prototype as unknown as {scrollTo?: unknown}).scrollTo;
});
