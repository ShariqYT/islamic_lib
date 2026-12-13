import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EqualizerDialog } from './equalizer-dialog';
import { defaultPlayerPreferences } from './player-preferences';

vi.mock('react-dom', async (importOriginal) => ({ ...(await importOriginal<typeof import('react-dom')>()), createPortal: (node: React.ReactNode) => node }));
afterEach(() => vi.unstubAllGlobals());

describe('player equalizer dialog', () => {
  it('is absent until opened', () => {
    expect(renderToStaticMarkup(<EqualizerDialog open={false} onClose={() => {}} settings={defaultPlayerPreferences} onChange={() => {}} disabled={false} note="Local audio"/>)).toBe('');
  });
  it('provides an accessible dialog with the shared five-band controls', () => {
    vi.stubGlobal('document', { body: {} });
    const html = renderToStaticMarkup(<EqualizerDialog open onClose={() => {}} settings={defaultPlayerPreferences} onChange={() => {}} disabled={false} note="Local audio"/>);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Close equalizer"');
    expect((html.match(/type="range"/g) ?? [])).toHaveLength(5);
  });
  it('disables effects for Cast and explains why', () => {
    vi.stubGlobal('document', { body: {} });
    const html = renderToStaticMarkup(<EqualizerDialog open onClose={() => {}} settings={defaultPlayerPreferences} onChange={() => {}} disabled note="Cast"/>);
    expect(html).toContain('unavailable while audio is routed to a Cast device');
    expect((html.match(/disabled=""/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });
});
