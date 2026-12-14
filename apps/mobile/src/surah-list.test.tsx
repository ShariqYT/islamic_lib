// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { SurahList } from './surah-list';

let intersection: IntersectionObserverCallback;
class Observer {
  constructor(callback: IntersectionObserverCallback) { intersection = callback; }
  observe() {} disconnect() {} unobserve() {} takeRecords() { return []; }
  readonly root = null; readonly rootMargin = ''; readonly thresholds = [];
}
afterEach(() => { vi.unstubAllGlobals(); });
it('renders a batch, loads more when scrolled, and filters the complete list', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('IntersectionObserver', Observer);
  const surahs = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, name: `عربية ${i + 1}`, transliteration: `Surah ${i + 1}`, translation: 'Translation', totalVerses: 7 }));
  const container = document.createElement('div'); const root = createRoot(container); const open = vi.fn();
  const render = (query: string) => root.render(<SurahList surahs={surahs} query={query} onQuery={() => {}} onOpen={open}/>);
  await act(async () => render(''));
  expect(container.querySelectorAll('.surah')).toHaveLength(12);
  await act(async () => intersection([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
  expect(container.querySelectorAll('.surah')).toHaveLength(24);
  await act(async () => render('Surah 30'));
  expect(container.querySelectorAll('.surah')).toHaveLength(1);
  await act(async () => container.querySelector<HTMLButtonElement>('.surah')!.click());
  expect(open).toHaveBeenCalledWith(30);
  await act(async () => root.unmount());
});
it('keeps a show-more control when IntersectionObserver is unavailable', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('IntersectionObserver', undefined);
  const surahs = Array.from({ length: 15 }, (_, i) => ({ id: i + 1, name: 'عربية', transliteration: `Surah ${i + 1}`, translation: 'Translation', totalVerses: 7 }));
  const container = document.createElement('div'); const root = createRoot(container);
  await act(async () => root.render(<SurahList surahs={surahs} query="" onQuery={() => {}} onOpen={() => {}}/>));
  await act(async () => container.querySelector<HTMLButtonElement>('.surah-more button')!.click());
  expect(container.querySelectorAll('.surah')).toHaveLength(15);
  await act(async () => root.unmount());
});
