// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
import { TrackOptions } from './track-options';
let root: ReturnType<typeof createRoot>;
beforeEach(() => { (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true; document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!); });
afterEach(async () => { await act(async () => root.unmount()); });
it('opens recording options and pre-fills the copyright report with the recording ID', async () => {
  const id = '1234567890abcdef12345678';
  await act(async () => root.render(<TrackOptions track={{ id, slug: 'one', title: 'One' }} onPlay={() => {}} onQueue={() => {}} onDownload={() => {}} onOpen={() => {}}><span>One</span></TrackOptions>));
  await act(async () => document.querySelector<HTMLButtonElement>('.track-more')!.click());
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Add to queue');
  await act(async () => [...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Report copyright'))!.click());
  expect(document.querySelector<HTMLInputElement>('input[readonly]')?.value).toBe(id);
});
it('does not offer copyright reports for local recordings', async () => {
  await act(async () => root.render(<TrackOptions track={{ id: '1234567890abcdef12345678', slug: '', title: 'Local' }} onPlay={() => {}} onQueue={() => {}} onDownload={() => {}} reportAvailable={false}><span>Local</span></TrackOptions>));
  await act(async () => document.querySelector<HTMLButtonElement>('.track-more')!.click());
  expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain('Report copyright');
});
it('adds the chosen local recording to the chosen playlist', async () => {
  const add = vi.fn();
  await act(async () => root.render(<TrackOptions track={{ id: 'local', slug: '', title: 'Local' }} onPlay={() => {}} onQueue={() => {}} onDownload={() => {}} reportAvailable={false} playlists={[{ id: 'p1', title: 'Morning' }]} onPlaylist={add}><span>Local</span></TrackOptions>));
  await act(async () => document.querySelector<HTMLButtonElement>('.track-more')!.click());
  await act(async () => [...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Add to playlist'))!.click());
  await act(async () => [...document.querySelectorAll('button')].find((button) => button.textContent === 'Morning')!.click());
  expect(add).toHaveBeenCalledWith('p1');
});
