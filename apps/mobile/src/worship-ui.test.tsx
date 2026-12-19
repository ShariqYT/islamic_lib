// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Compass } from './compass';
import { Hisn } from './hisn';
import { DhikrCounter } from './dhikr';

let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear(); document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
});
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; vi.unstubAllGlobals(); });

describe('worship tools interface', () => {
  it('counts rapid taps, supports decrement, and asks before reset', async () => {
    await act(async () => root.render(<DhikrCounter/>));
    const countButton = () => document.querySelector<HTMLButtonElement>('.dhikr-tap')!;
    await act(async () => { countButton().click(); countButton().click(); countButton().click(); });
    expect(countButton().getAttribute('aria-label')).toContain('Current count 3');
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Decrease dhikr count"]')!.click());
    expect(countButton().getAttribute('aria-label')).toContain('Current count 2');
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Reset dhikr count"]')!.click());
    expect(countButton().getAttribute('aria-label')).toContain('Current count 2');
    await act(async () => [...document.querySelectorAll<HTMLButtonElement>('.dhikr-confirm button')].find((button) => button.textContent?.includes('Reset'))!.click());
    expect(countButton().getAttribute('aria-label')).toContain('Current count 0');
  });
  it('shows a bearing before the sensor starts and gives an honest unavailable state', async () => {
    vi.stubGlobal('DeviceOrientationEvent', undefined);
    await act(async () => root.render(<Compass bearing={123.4}/>));
    expect(document.querySelector('[role="img"]')?.getAttribute('aria-label')).toContain('123° from true north');
    expect(document.querySelector('.qibla-readings')?.textContent).toContain('Start compass');
    await act(async () => document.querySelector<HTMLButtonElement>('.qibla-toggle')!.click());
    expect(document.querySelector('[role="status"]')?.textContent).toContain('does not provide a compass');
  });
  it('reports when an available orientation API produces no compass readings', async () => {
    vi.stubGlobal('DeviceOrientationEvent', class DeviceOrientationEvent {});
    vi.useFakeTimers();
    try {
      await act(async () => root.render(<Compass bearing={123.4}/>));
      await act(async () => document.querySelector<HTMLButtonElement>('.qibla-toggle')!.click());
      expect(document.querySelector('[role="status"]')?.textContent).toContain('Waiting for a compass reading');
      await act(async () => vi.advanceTimersByTime(6000));
      expect(document.querySelector('[role="status"]')?.textContent).toContain('No compass reading available');
    } finally {
      vi.useRealTimers();
    }
  });
  it('starts only on request and displays an absolute sensor direction', async () => {
    vi.stubGlobal('DeviceOrientationEvent', class DeviceOrientationEvent {});
    await act(async () => root.render(<Compass bearing={100}/>));
    expect(document.querySelector('.qibla-dial')?.className).toContain('is-waiting');
    expect(document.querySelector('.qibla-direction-line')).toBeNull();
    await act(async () => document.querySelector<HTMLButtonElement>('.qibla-toggle')!.click());
    const event = new Event('deviceorientationabsolute');
    Object.assign(event, { alpha: 270, beta: 0, gamma: 0, absolute: true });
    await act(async () => window.dispatchEvent(event));
    expect(document.querySelector('[role="img"]')?.getAttribute('aria-label')).toContain('Heading 90 degrees. Qibla 10 degrees clockwise');
    expect((document.querySelector('.qibla-direction-line') as HTMLElement).style.transform).toContain('rotate(10deg)');
    await act(async () => document.querySelector<HTMLButtonElement>('.qibla-toggle')!.click());
    expect(document.querySelector('.qibla-dial')?.className).toContain('is-waiting');
  });

  it('searches Hisn chapters and offers a retry when the source fails', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ok: true, json: async () => ({ entries: [{ ID: 1, ARABIC_TEXT: 'دعاء', TRANSLATED_TEXT: 'Remembrance', REPEAT: 1 }] }) });
    vi.stubGlobal('fetch', fetchMock);
    await act(async () => root.render(<Hisn/>));
    const search = document.querySelector<HTMLInputElement>('input[aria-label="Search Hisn chapters"]')!;
    await act(async () => { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; setter.call(search, 'wake up'); search.dispatchEvent(new Event('input', { bubbles: true })); });
    const chapter = document.querySelector<HTMLButtonElement>('.hisn-chapter')!;
    expect(chapter.textContent?.toLowerCase()).toContain('wake up');
    await act(async () => { chapter.click(); });
    expect(document.querySelector('.hisn-status')?.textContent).toContain('Could not load');
    await act(async () => { document.querySelector<HTMLButtonElement>('.hisn-retry')!.click(); });
    expect(document.querySelector('.hisn-entry')?.textContent).toContain('Remembrance');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows Roman and English to the left of Arabic and Urdu for each dhikr preset', async () => {
    await act(async () => root.render(<DhikrCounter/>));
    expect(document.querySelector('.recitation-left')?.textContent).toContain('SubhanAllah');
    expect(document.querySelector('.recitation-left')?.textContent).toContain('Glory be to Allah');
    expect(document.querySelector('.recitation-right [lang="ar"]')?.textContent).toContain('سُبْحَانَ');
    expect(document.querySelector('.recitation-right [lang="ur"]')?.textContent).toContain('اللہ پاک ہے');
    const trigger = document.querySelector<HTMLButtonElement>('[aria-label^="Remembrance:"]')!;
    await act(async () => trigger.click());
    const option = document.querySelector<HTMLButtonElement>('[role="option"][value="alhamdulillah"]')!;
    expect(option.querySelector('[lang="ar"]')?.textContent).toContain('ٱلْحَمْدُ');
    expect(option.querySelector('[lang="ur"]')?.textContent).toContain('تمام تعریف');
    await act(async () => option.click());
    expect(document.querySelector('.recitation-left')?.textContent).toContain('Alhamdulillah');
    expect(document.querySelector('.recitation-right [lang="ur"]')?.textContent).toContain('تمام تعریف');
  });

  it('advances at the target, skips completed remembrances and celebrates the full cycle', async () => {
    await act(async () => root.render(<DhikrCounter/>));
    const tap = () => document.querySelector<HTMLButtonElement>('.dhikr-tap')!;
    await act(async () => { for (let n = 0; n < 33; n++) tap().click(); });
    expect(document.querySelector('.recitation-left')?.textContent).toContain('Alhamdulillah');
    expect(tap().getAttribute('aria-label')).toContain('Current count 0, target 33');
    const saved = JSON.parse(localStorage.getItem('islamiclib-mobile-dhikr-v1')!);
    expect(saved.counts.subhanallah).toBe(33);
    expect(saved.completed).toEqual(['subhanallah']);
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label^="Remembrance:"]')!.click());
    expect(document.querySelector<HTMLButtonElement>('[role="option"][value="subhanallah"]')?.disabled).toBe(true);
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click());
    await act(async () => { for (let n = 0; n < 6 * 33; n++) tap().click(); });
    expect(document.querySelector('.dhikr-complete')?.textContent).toContain('You completed all 7 remembrances');
    const final = JSON.parse(localStorage.getItem('islamiclib-mobile-dhikr-v1')!);
    expect(final.completed).toHaveLength(7);
    expect(Object.values(final.counts)).toEqual(Array(7).fill(33));
    await act(async () => document.querySelector<HTMLButtonElement>('.dhikr-complete button')!.click());
    expect(tap().getAttribute('aria-label')).toContain('Current count 0, target 33');
    expect(document.querySelector('.recitation-left')?.textContent).toContain('SubhanAllah');
  });

});
