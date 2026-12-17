// @vitest-environment jsdom
import { act, createElement } from '../apps/desktop/node_modules/react';
import { createRoot } from '../apps/desktop/node_modules/react-dom/client';
import { describe, expect, it } from 'vitest';
import { usePlayer } from '../apps/desktop/src/stores/player';
import { SelectionBar } from '../apps/desktop/src/components/SelectionBar';
import { removableSelectionIds } from '../apps/desktop/src/lib/library';
import type { Track } from '../apps/desktop/src/types';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const local = { id: 'local-test', source: 'local', title: 'Local', reciter: 'A', album: 'A', duration: 60, palette: 'blue', mark: 'L' } as Track;
const online = { id: 'online-test', source: 'online', title: 'Online', reciter: 'B', album: 'B', duration: 60, palette: 'blue', mark: 'O' } as Track;

describe('selection removal safety', () => {
  it('only allows offline items outside the catalog', () => {
    expect(removableSelectionIds([local, online], [local.id, online.id], 'online')).toEqual([]);
    expect(removableSelectionIds([local, online], [local.id, online.id], 'library')).toEqual([local.id]);
    expect(removableSelectionIds([local, online], [online.id], 'library')).toEqual([]);
  });
  it('hides Remove and blocks Delete on the catalog selection bar', async () => {
    const previous = usePlayer.getState();
    usePlayer.setState({ page: 'online', tracks: [local, online], selection: [local.id, online.id], queue: [online.id], excludedPaths: [] });
    const host = document.createElement('div'); document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => root.render(createElement(SelectionBar)));
    expect(host.querySelector('.selection-bar-danger')).toBeNull();
    expect(host.textContent).toContain('Favorite');
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true })));
    expect(usePlayer.getState().tracks.map((track) => track.id)).toEqual([local.id, online.id]);
    expect(usePlayer.getState().excludedPaths).toEqual([]);
    await act(async () => usePlayer.setState({ page: 'library' }));
    expect(host.querySelector('.selection-bar-danger')?.textContent).toContain('Remove local (1)');
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true })));
    expect(usePlayer.getState().tracks.map((track) => track.id)).toEqual([online.id]);
    expect(usePlayer.getState().queue).toEqual([online.id]);
    expect(usePlayer.getState().excludedPaths).not.toContain(online.id);
    await act(async () => root.unmount()); host.remove();
    usePlayer.setState(previous);
  });
  it('can restore a catalog recording excluded by older versions', () => {
    const previous = usePlayer.getState();
    usePlayer.setState({ tracks: [], excludedPaths: [online.id], selection: [], queue: [], currentId: '' });
    usePlayer.getState().addOnlineTracks([online]);
    expect(usePlayer.getState().tracks).toEqual([online]);
    usePlayer.getState().setTracks([]);
    expect(usePlayer.getState().tracks).toEqual([online]);
    usePlayer.setState(previous);
  });
  it('rejects online ids at the store boundary even when called directly', () => {
    const previous = usePlayer.getState();
    usePlayer.setState({ tracks: [online], selection: [online.id], queue: [online.id], currentId: online.id, excludedPaths: [] });
    expect(usePlayer.getState().removeTracksFromLibrary([online.id])).toBe(0);
    expect(usePlayer.getState().tracks).toEqual([online]);
    expect(usePlayer.getState().queue).toEqual([online.id]);
    expect(usePlayer.getState().excludedPaths).toEqual([]);
    usePlayer.setState(previous);
  });
});
