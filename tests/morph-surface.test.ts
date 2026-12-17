// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { morphSurface } from '@/app/ui/morph-surface';

describe('trigger-to-popup surface animation', () => {
  afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it('animates the actual popup from its trigger without creating a second surface', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
    const trigger = document.createElement('button');
    const popup = document.createElement('div');
    popup.textContent = 'Search results';
    document.body.append(trigger, popup);
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({ left: 800, top: 20, width: 40, height: 40 } as DOMRect);
    vi.spyOn(popup, 'getBoundingClientRect').mockReturnValue({ left: 300, top: 200, width: 600, height: 400 } as DOMRect);
    const cancel = vi.fn();
    const animate = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => ({ playState: 'running', cancel, onfinish: null, oncancel: null }));
    Object.defineProperty(popup, 'animate', { value: animate, configurable: true });
    morphSurface('search', trigger, popup);
    expect(animate.mock.calls[0][0][0].transform).toContain('translate(220px, -360px)');
    expect(popup.textContent).toBe('Search results');
    expect(document.body.children).toHaveLength(2);
    morphSurface('search', trigger, popup);
    expect(animate).toHaveBeenCalledTimes(1);
    morphSurface('search', trigger, popup, true);
    expect(cancel).toHaveBeenCalled();
    expect(animate.mock.calls[1][0][2].transform).toContain('translate(220px, -360px)');
  });
  it('skips animation for reduced motion', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
    const popup = document.createElement('div');
    const animate = vi.fn();
    Object.defineProperty(popup, 'animate', { value: animate });
    morphSurface('more', document.createElement('button'), popup);
    expect(animate).not.toHaveBeenCalled();
  });
});
