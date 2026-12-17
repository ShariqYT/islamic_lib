// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { PrayerIllustrations } from './prayer-illustrations';

describe('mobile prayer illustrations', () => {
  it('renders the correct bundled images in order for tashahhud and qunut', async () => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => root.render(<PrayerIllustrations stepName="Tashahhud"/>));
    expect([...container.querySelectorAll('img')].map((img) => img.getAttribute('alt'))).toEqual([
      'Right index finger raised during tashahhud', 'Right index fingertip lowered to touch the knee during tashahhud',
    ]);
    expect([...container.querySelectorAll('img')].every((img) => img.getAttribute('src'))).toBe(true);
    await act(async () => root.render(<PrayerIllustrations stepName="Qunut"/>));
    expect([...container.querySelectorAll('figcaption b')].map((node) => node.textContent)).toEqual(['Raise hands', 'Fold hands and recite Qunut']);
    await act(async () => root.unmount());
  });
});
