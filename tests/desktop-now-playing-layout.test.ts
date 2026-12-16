import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const stage = readFileSync('apps/desktop/src/components/NowPlayingDeck.tsx', 'utf8');
const app = readFileSync('apps/desktop/src/App.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop now playing', () => {
  it('animates the stage to and from the mini player without squashing the content', () => {
    expect(stage).toContain('document.querySelector<HTMLElement>(".bottom-player")?.getBoundingClientRect()');
    expect(stage).toContain('transformOrigin: "center center"');
    expect(stage).toContain('scaleX: launcher.width / window.innerWidth');
    expect(stage).toContain('exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : .08 } }}');
    expect(stage).toContain('y: launcher.top + launcher.height / 2 - (chromeHeight + stageHeight / 2)');
    expect(stage).toContain('initial={quietMotion ? false : { ...origin');
    expect(stage).toContain('...origin, opacity: 0, borderRadius: 18');
    expect(stage).toContain('stiffness: 110, damping: 19, mass: 1.15');
    expect(stage).toContain('delay: quietMotion ? 0 : .28');
    expect(stage).toContain('powerMode === "power-saver" || reducedMotion === true');
    expect(app).toContain('expanded: mounted.expanded || expanded');
  });
  it('keeps the artwork unframed and its backdrop less blurred', () => {
    expect(css).toMatch(/\.expanded-art-wrap \{[^}]*overflow: visible;[^}]*box-shadow: none;/);
    expect(css).toContain('filter: blur(22px) saturate(1.2)');
    expect(css).toContain(':root[data-power="balanced"] .expanded-artwork-backdrop img { filter: blur(12px)');
    expect(css).toMatch(/\.expanded-art \{[^}]*box-shadow: 0 28px 65px rgba\(0,0,0,\.35\)/);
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
