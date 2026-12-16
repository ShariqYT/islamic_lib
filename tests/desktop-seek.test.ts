// @vitest-environment jsdom
import { act, createElement } from '../apps/desktop/node_modules/react';
import { createRoot } from '../apps/desktop/node_modules/react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { SeekBar, seekTo } from '../apps/desktop/src/components/SeekBar';
import { usePlayer } from '../apps/desktop/src/stores/player';
import { readFileSync } from 'node:fs';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('desktop playback seeking', () => {
  it('sends clicks and drags to the audio engine for browser local files', async () => {
    const previous = usePlayer.getState();
    usePlayer.setState({ currentId: 'seek-test', tracks: [{ id: 'seek-test', path: 'blob:local', duration: 200 } as never], playing: false, elapsed: 0, elapsedFloat: 0 });
    const targets: number[] = [];
    const listener = (event: Event) => targets.push((event as CustomEvent<number>).detail);
    window.addEventListener('nasheed-seek', listener);
    const host = document.createElement('div'); document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => root.render(createElement(SeekBar, { duration: 200, ariaLabel: 'Playback position' })));
    const slider = host.querySelector('[role="slider"]')! as HTMLElement;
    slider.getBoundingClientRect = () => ({ left: 10, width: 200, top: 0, right: 210, bottom: 20, height: 20, x: 10, y: 0, toJSON() {} });
    await act(async () => {
      slider.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 60 }));
      slider.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 160 }));
      slider.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 160 }));
    });
    expect(targets).toEqual([50, 150]);
    const globalKey = vi.fn(); window.addEventListener('keydown', globalKey);
    await act(async () => slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })));
    expect(targets.at(-1)).toBe(5);
    expect(globalKey).not.toHaveBeenCalled();
    window.removeEventListener('keydown', globalKey);
    await act(async () => root.unmount()); host.remove();
    window.removeEventListener('nasheed-seek', listener);
    usePlayer.setState(previous);
  });
  it('keeps simulated preview tracks seekable without sending an audio event', () => {
    const previous = usePlayer.getState();
    usePlayer.setState({ currentId: 'simulated', tracks: [{ id: 'simulated', duration: 200 } as never] });
    const listener = vi.fn(); window.addEventListener('nasheed-seek', listener);
    seekTo(42);
    expect(usePlayer.getState().elapsedFloat).toBe(42);
    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener('nasheed-seek', listener);
    usePlayer.setState(previous);
  });
  it('uses the same engine-aware seek path in the bottom bar', () => {
    const source = readFileSync('apps/desktop/src/components/BottomPlayer.tsx', 'utf8');
    expect(source).toContain('import { seekTo } from "./SeekBar"');
    expect(source).toContain('seekTo(seconds)');
    expect(source).toContain('onPointerDown={seekDrag.onPointerDown}');
  });
});
