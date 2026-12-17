// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ListeningInsights } from './listening-insights';
import type { LocalRecording } from './library';
let root: Root;
beforeEach(() => { (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true; document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!); });
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; });
describe('desktop-aligned listening insights', () => {
  it('displays an honest empty state and opens the library', async () => {
    const browse = vi.fn(); await act(async () => root.render(<ListeningInsights stats={[]} library={[]} onPlay={vi.fn()} onBrowse={browse}/>));
    expect(document.body.textContent).toContain('No listening yet'); expect(document.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Library explored 0 percent');
    await act(async () => document.querySelector<HTMLButtonElement>('.mobile-stats-start')!.click()); expect(browse).toHaveBeenCalled();
  });
  it('shows desktop sections, time per play and clickable history', async () => {
    const play = vi.fn(); const library = [{ id: 'a', title: 'One', name: 'One', artist: 'Voice', album: 'Album', favorite: true }] as LocalRecording[];
    const stats = [{ id: 'a', title: 'One', artist: 'Voice', album: 'Album', plays: 2, seconds: 120, completed: 0, lastPlayed: 1 }];
    await act(async () => root.render(<ListeningInsights stats={stats} library={library} onPlay={play} onBrowse={vi.fn()}/>));
    expect(document.body.textContent).toContain('Time per play 1:00'); expect(document.body.textContent).toContain('Most listened'); expect(document.body.textContent).toContain('Time per reciter'); expect(document.body.textContent).toContain('Albums you live in'); expect(document.body.textContent).toContain('Recent activity');
    expect(document.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Library explored 100 percent');
    await act(async () => document.querySelector<HTMLButtonElement>('.mobile-stats-track')!.click()); expect(play).toHaveBeenCalledWith('a');
  });
  it('retains long album and recording names in their panels', async () => {
    const title = 'A very long album title '.repeat(12).trim();
    const library = [{ id: 'a', title, name: title, artist: 'Voice', album: title, favorite: false }] as LocalRecording[];
    const stats = [{ id: 'a', title, artist: 'Voice', album: title, plays: 1, seconds: 12, completed: 0, lastPlayed: 1 }];
    await act(async () => root.render(<ListeningInsights stats={stats} library={library} onPlay={vi.fn()} onBrowse={vi.fn()}/>));
    expect(document.querySelector('.mobile-stats-bar [title]')?.getAttribute('title')).toBe('Voice');
    expect([...document.querySelectorAll('.mobile-stats-bar [title]')].some((element) => element.getAttribute('title') === title)).toBe(true);
    expect(document.querySelector('.mobile-stats-recent')?.getAttribute('aria-label')).toContain(title);
  });

});
