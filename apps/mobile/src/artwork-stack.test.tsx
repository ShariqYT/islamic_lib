// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', () => ({ convertFileSrc: (path: string) => path }));
vi.mock('./artwork', () => ({ Artwork: ({ localSource }: { localSource?: string }) => <span className="artwork-frame" data-source={localSource}/> }));
import { ArtworkStack } from './artwork-stack';
import type { LocalRecording } from './library';
it('stacks up to three recordings in order and handles an empty playlist', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); const root = createRoot(container);
  const tracks = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, artworkPath: id } as LocalRecording));
  await act(async () => root.render(<ArtworkStack tracks={tracks}/>));
  expect([...container.querySelectorAll('.artwork-frame')].map((el) => el.getAttribute('data-source'))).toEqual(['a', 'b', 'c']);
  expect(container.querySelector('.artwork-stack')?.getAttribute('aria-hidden')).toBe('true');
  await act(async () => root.render(<ArtworkStack tracks={[]}/>));
  expect(container.querySelector('.artwork-stack-empty')).not.toBeNull();
  await act(async () => root.unmount());
});
