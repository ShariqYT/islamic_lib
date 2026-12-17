// @vitest-environment jsdom
import { act, createElement, useRef } from '../apps/desktop/node_modules/react';
import { createRoot } from '../apps/desktop/node_modules/react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { initialVerseRange, extendVerseRange, rangeForAudioVerse } from '../apps/desktop/src/lib/quranBatches';
import { useNearViewport } from '../apps/desktop/src/lib/useNearViewport';
import { usePlayer } from '../apps/desktop/src/stores/player';
import { completeKhatamRange, globalVerseNumber, khatamPortions } from '../apps/desktop/src/services/quran';
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('progressive Quran rendering', () => {
  it('starts with a bounded range, including deep links, and extends in both directions', () => {
    expect(initialVerseRange(286, null)).toEqual({ start: 0, end: 20 });
    const deep = initialVerseRange(286, 255);
    expect(deep.end - deep.start).toBe(20);
    expect(deep.start).toBeLessThan(254);
    expect(deep.end).toBeGreaterThan(254);
    expect(extendVerseRange(deep, 286, 'earlier').start).toBe(deep.start - 20);
    expect(extendVerseRange({ start: 0, end: 280 }, 286, 'later').end).toBe(286);
    expect(initialVerseRange(7, null)).toEqual({ start: 0, end: 7 });
    expect(rangeForAudioVerse({ start: 251, end: 271 }, 286, 1)).toEqual({ start: 0, end: 20 });
    expect(rangeForAudioVerse({ start: 0, end: 20 }, 286, 21)).toEqual({ start: 0, end: 40 });
  });
  it('observes the app scroller and cleans up when disabled', async () => {
    const instances: { callback: IntersectionObserverCallback; options?: IntersectionObserverInit; observe: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
    class FakeObserver {
      callback: IntersectionObserverCallback; options?: IntersectionObserverInit; observe = vi.fn(); disconnect = vi.fn();
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) { this.callback = callback; this.options = options; instances.push(this); }
    }
    const original = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver;
    const onNear = vi.fn();
    function Harness({ enabled }: { enabled: boolean }) { const ref = useRef<HTMLButtonElement>(null); useNearViewport(ref, enabled, onNear); return createElement('div', { className: 'canvas-scroll' }, createElement('button', { ref }, 'More')); }
    const host = document.createElement('div'); document.body.appendChild(host); const root = createRoot(host);
    await act(async () => root.render(createElement(Harness, { enabled: true })));
    expect(instances[0]!.options?.root).toBe(host.querySelector('.canvas-scroll'));
    instances[0]!.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(onNear).toHaveBeenCalledOnce();
    await act(async () => root.render(createElement(Harness, { enabled: false })));
    expect(instances[0]!.disconnect).toHaveBeenCalledOnce();
    await act(async () => root.unmount()); host.remove(); globalThis.IntersectionObserver = original;
  });
  it('retains a continuous plan session across a reader exit and clears it when cancelled', () => {
    const old = usePlayer.getState();
    const plan = { days: 30, startDate: '2026-01-01', done: [], createdAt: 987 };
    usePlayer.getState().setKhatamPlan(plan);
    usePlayer.getState().setKhatamReadingSession({ startId: 1, surah: 1, planCreatedAt: 987 });
    expect(completeKhatamRange(plan, 1, globalVerseNumber(2, 1) - 1).done).toEqual([]);
    usePlayer.getState().setKhatamReadingSession({ startId: 1, surah: 2, planCreatedAt: 987 });
    const result = completeKhatamRange(plan, usePlayer.getState().khatamReadingSession!.startId, globalVerseNumber(3, 1) - 1);
    expect(result.done).toContain(khatamPortions(30)[0]!.day);
    usePlayer.getState().setKhatamPlan(result);
    expect(usePlayer.getState().khatamReadingSession?.surah).toBe(2);
    usePlayer.getState().setKhatamPlan(null);
    expect(usePlayer.getState().khatamReadingSession).toBeNull();
    usePlayer.setState(old);
  });
});
