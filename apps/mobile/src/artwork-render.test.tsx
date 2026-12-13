// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { Artwork } from './artwork';

it('prefers local artwork and falls back to catalog artwork if the local image fails', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root')!);
  await act(async () => root.render(<Artwork localSource="asset://local-cover" url="/api/catalog/tracks/example/artwork"/>));
  expect(document.querySelector('img')?.getAttribute('src')).toBe('asset://local-cover');
  await act(async () => document.querySelector('img')!.dispatchEvent(new Event('error')));
  expect(document.querySelector('img')?.getAttribute('src')).toBe('https://islamiclib.vercel.app/api/catalog/tracks/example/artwork');
  await act(async () => root.unmount());
  document.body.innerHTML = '';
});
