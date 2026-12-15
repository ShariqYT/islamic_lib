import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { artworkColorFromPixels } from '../apps/desktop/src/lib/artworkColor';
import { smoothVisualizerValue, visualizerBarCount } from '../apps/desktop/src/lib/visualizerMath';

describe('desktop artwork and visualization', () => {
  it('selects a representative cover color, excluding transparent and near-white pixels', () => {
    const pixels = new Uint8ClampedArray([200, 65, 120, 255, 203, 67, 123, 255, 255, 255, 255, 255, 0, 200, 0, 0]);
    expect(artworkColorFromPixels(pixels)).toBe('rgb(201, 66, 121)');
    expect(artworkColorFromPixels(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 0]))).toBeNull();
  });
  it('smooths consistently across frame rates and fits bars into compact canvases', () => {
    const one = smoothVisualizerValue(0, 1, 1 / 30);
    const half = smoothVisualizerValue(0, 1, 1 / 60);
    expect(smoothVisualizerValue(half, 1, 1 / 60)).toBeCloseTo(one);
    expect(visualizerBarCount(100, 52, 96)).toBe(20);
    expect(visualizerBarCount(400, 40, 96)).toBe(40);
  });
  it('uses artwork for lyric accents and suppresses theme glows over artwork', () => {
    const css = readFileSync('apps/desktop/src/styles.css', 'utf8');
    const stage = readFileSync('apps/desktop/src/components/NowPlayingDeck.tsx', 'utf8');
    expect(stage).toContain('readArtworkColor(track.artworkUrl)');
    expect(stage).toContain('coverColor.src === track.artworkUrl');
    expect(css).toContain('var(--lyric-accent, var(--accent))');
    expect(css).toContain('.expanded-stage.has-cover-art .expanded-ambient { background: var(--bg) !important;');
    expect(css).toContain('.expanded-stage.has-cover-art .expanded-art { filter: none; }');
  });
});
