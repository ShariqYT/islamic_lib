// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { getPreferredSinkId, setAudioOutputDevice, setLiveAudioElement } from '../apps/desktop/src/lib/liveProgress';

const read = (path: string) => readFileSync(`apps/desktop/src/${path}`, 'utf8');

describe('desktop connect and sleep controls', () => {
  it('keeps the sleep popover above the tabs and animates both directions', () => {
    const sleep = read('components/SleepTimer.tsx');
    const css = read('styles.css');
    expect(css).toContain('.expanded-stage .expanded-top { z-index: 10; }');
    expect(css).toContain('.sleep-timer-down { transform-origin: top right; }');
    expect(sleep).toContain('<AnimatePresence>');
    expect(sleep).toContain('exit={quietMotion ?');
    expect(sleep).toContain('aria-expanded={open}');
  });
  it('opens Connect from the active launcher and keeps only the EQ tab in the expanded player', () => {
    const connect = read('components/ConnectDialog.tsx');
    const player = read('components/BottomPlayer.tsx');
    const stage = read('components/NowPlayingDeck.tsx');
    expect(connect).toContain('<GooeyModal');
    expect(connect).toContain('sourceSelector={sourceSelector}');
    expect(connect).not.toContain('if (!open) return null');
    expect(player).toContain('usePlayer.getState().expanded ? ".expanded-connect-trigger" : ".bp-more"');
    expect(stage).toContain('expanded-connect-trigger');
    expect(stage).not.toContain('aria-label="Toggle equalizer"');
    expect(stage).toMatch(/Equalizer\s*<\/button>/);
    expect(connect).toContain('Local files cannot be transferred');
    expect(connect).toContain('queuedTracks.some((item) => item.onlineId === track.onlineId)');
  });
  it('does not report a failed audio device switch as selected', async () => {
    const audio = document.createElement('audio');
    Object.assign(audio, { setSinkId: vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('blocked')) });
    setLiveAudioElement(audio);
    expect(await setAudioOutputDevice('first')).toBe(true);
    expect(await setAudioOutputDevice('second')).toBe(false);
    expect(getPreferredSinkId()).toBe('first');
    setLiveAudioElement(null);
    await setAudioOutputDevice('');
  });
});
