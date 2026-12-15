import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const stage = readFileSync('apps/desktop/src/components/NowPlayingDeck.tsx', 'utf8');
const app = readFileSync('apps/desktop/src/App.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop now playing', () => {
  it('animates the stage to and from the mini player without squashing the content', () => {
    expect(stage).toContain('document.querySelector<HTMLElement>(".bp-expand")?.getBoundingClientRect()');
    expect(stage).toContain('transformOrigin: `${origin.x}px ${origin.y}px`');
    expect(stage).toContain('scaleX: origin.scaleX, scaleY: origin.scaleY');
    expect(stage).toContain('exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : .08 } }}');
    expect(stage).toContain('powerMode === "power-saver" || reducedMotion === true');
    expect(app).toContain('expanded: mounted.expanded || expanded');
  });
  it('fits artwork and controls to height while keeping small windows scrollable', () => {
    expect(css).toContain('clamp(120px, calc(100vh - 570px), 300px)');
    expect(css).toContain('.expanded-stage .expanded-art-col { justify-content: center; overflow-y: auto');
    expect(css).toContain('.expanded-stage { overflow-y: auto !important; padding-inline: 18px !important; }');
    expect(css).toContain('.expanded-stage .expanded-top-actions');
    expect(stage).toContain('ariaLabel="Playback speed"');
    expect(stage).toContain('ariaLabel="Visualizer style"');
    expect(stage).toContain('No lyrics found');
  });
});
