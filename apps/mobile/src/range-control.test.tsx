// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { RangeControl } from './range-control';

it('keeps range semantics and reflects the actual value in the track', () => {
  const html = renderToStaticMarkup(<RangeControl aria-label="Gain" min={-12} max={12} value={6} onChange={() => {}}/>);
  expect(html).toContain('type="range"');
  expect(html).toContain('aria-label="Gain"');
  expect(html).toContain('--range-progress:75%');
  expect(renderToStaticMarkup(<RangeControl min={0} max={1} value={3} onChange={() => {}}/>)).toContain('--range-progress:100%');
});
