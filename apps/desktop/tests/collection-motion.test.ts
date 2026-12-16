import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CollectionSurface, CollectionTransition } from '../src/components/CollectionTransition';
import { usePlayer } from '../src/stores/player';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let container: HTMLDivElement;
const initial = usePlayer.getState();
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); usePlayer.setState(initial, true); });

describe('collection open and close transitions', () => {
  it.each(['album', 'reciter', 'playlist'] as const)('keeps exiting %s views inert and restores focus on close', async (kind) => {
    usePlayer.setState({ powerMode: 'balanced' });
    container = document.createElement('div'); document.body.appendChild(container);
    root = createRoot(container);
    const view = (open: boolean) => React.createElement(CollectionTransition, { kind, viewKey: open ? 'detail:item' : 'index' }, open
      ? React.createElement('section', { className: 'collection-morph-hero' }, React.createElement(CollectionSurface, { kind, identity: 'item' }), 'Detail')
      : React.createElement('button', { 'data-collection-key': 'item', className: 'collection-morph-card' }, React.createElement(CollectionSurface, { kind, identity: 'item' }), 'Card'));
    await act(async () => root.render(view(false)));
    await act(async () => root.render(view(true)));
    const oldView = container.querySelector<HTMLElement>('[data-exiting="true"]');
    expect(oldView?.getAttribute('aria-hidden')).toBe('true');
    expect(oldView?.hasAttribute('inert')).toBe(true);
    expect(container.querySelector('.collection-morph-hero .collection-morph-surface')).toBeTruthy();
    await act(async () => root.render(view(false)));
    await act(async () => { await new Promise<void>((resolve) => requestAnimationFrame(() => resolve())); });
    expect((document.activeElement as HTMLElement)?.dataset.collectionKey).toBe('item');
  });
  it('skips overlapping animation in power-saver mode', async () => {
    usePlayer.setState({ powerMode: 'power-saver' });
    container = document.createElement('div'); document.body.appendChild(container);
    root = createRoot(container);
    const view = (open: boolean) => React.createElement(CollectionTransition, { kind: 'playlist', viewKey: open ? 'detail:item' : 'index' }, React.createElement('span', null, open ? 'Detail' : 'Index'));
    await act(async () => root.render(view(false)));
    await act(async () => root.render(view(true)));
    expect(container.textContent).toBe('Detail');
    expect(container.querySelector('[data-exiting]')).toBeNull();
  });
});
