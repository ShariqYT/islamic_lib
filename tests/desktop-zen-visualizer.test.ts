import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const read = (path: string) => readFileSync(`apps/desktop/src/${path}`, 'utf8');
const zen = read('components/ZenMode.tsx');
const stage = read('components/NowPlayingDeck.tsx');
const visualizer = read('components/AudioVisualizer.tsx');
const css = read('styles.css');

describe('desktop zen and now playing visualizers', () => {
  it('puts visualizers in visible content instead of behind opaque panels', () => {
    expect(stage).toContain('className="now-playing-visualizer"');
    expect(zen).toContain('className="zen-visualizer"');
    expect(stage).not.toContain('className="expanded-viz-bg"');
    expect(zen).not.toContain('className="zen-viz-bg"');
    expect(css).toContain('.zen-visualizer { width: min(500px, 78vw)');
    expect(css).toContain('.expanded-stage .now-playing-visualizer');
    expect(visualizer).toContain('Math.pow(frequencyBandLevel(data, i, count), .72)');
  });
  it('presents an artwork-led listening room that adapts to smaller windows', () => {
    expect(zen).toContain('className="zen-stage"');
    expect(zen).toContain('className="zen-listening"');
    expect(zen).toContain('{playing ? "Now playing" : "Paused"}');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)');
    expect(css).toContain('@media (max-width: 760px), (max-height: 620px)');
    expect(css).toContain('.zen-idle:focus-within { cursor: auto; }');
  });
  it('keeps an artwork backdrop visible in every power mode and prevents timer badge overlap', () => {
    expect(zen).toContain('className="zen-artwork-backdrop"');
    expect(css).toContain('.zen-artwork-backdrop { opacity: .84; }');
    expect(css).not.toContain(':root[data-power="power-saver"] .zen-artwork-backdrop,');
    expect(css).toContain(':root[data-power="power-saver"] .zen-artwork-backdrop { opacity: .38; }');
    expect(css).toContain('.zen-tools .icon-button-badge { display: none; }');
    expect(css).toContain('.zen-idle .zen-album, .zen-idle .zen-artist { opacity: 1; }');
  });
  it('aligns the sleep timer with the other Zen tools in either state', () => {
    expect(css).toContain('.zen-tools > .zen-tool, .zen-tools > .sleep-timer-wrap { flex: 0 0 40px; width: 40px; height: 40px; }');
    expect(css).toContain('.zen-tools .sleep-timer-wrap > .icon-button.is-active');
    expect(css).toContain('.zen-tools :is(.zen-tool, .sleep-timer-wrap > .icon-button):focus-visible');
    expect(css).toContain('@media (max-width: 280px)');
    const sleep = read('components/SleepTimer.tsx');
    expect(sleep).toContain('Sleep timer: ${formatRemaining(remaining ?? 0)}');
  });
  it('uses untransformed canvas dimensions while surfaces animate open', () => {
    expect(visualizer).toContain('canvas.clientWidth || box.width');
    expect(visualizer).toContain('canvas.clientHeight || box.height');
  });
  it('morphs Zen from its launcher and back while preserving quiet motion', () => {
    expect(zen).toContain('expanded ? ".zen-entry" : ".bp-more"');
    expect(zen).toContain('scaleX: rect.width / window.innerWidth');
    expect(zen).toContain('initial={quietMotion ? false : { ...originRef.current');
    expect(zen).toContain('...originRef.current, opacity: 0, borderRadius: 16');
    expect(zen).toContain('powerMode === "power-saver" || !!reducedMotion');
    expect(zen).toContain('className="zen-foreground"');
    expect(css).toContain('.zen-idle:focus-within');
  });
});
