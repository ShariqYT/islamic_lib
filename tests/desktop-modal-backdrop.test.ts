// @vitest-environment jsdom
import { act, createElement } from '../apps/desktop/node_modules/react';
import { createRoot } from '../apps/desktop/node_modules/react-dom/client';
import { describe, expect, it } from 'vitest';
import { BackdropLease, SharedBackdrop } from '../apps/desktop/src/components/ui/shared-backdrop';
import { readFileSync } from 'node:fs';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('shared desktop modal backdrop', () => {
  it('keeps one blur alive across overlapping exits and entries', async () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    const root = createRoot(host);
    const render = (first: boolean, second: boolean) => createElement('div', null,
      createElement(SharedBackdrop),
      first && createElement(BackdropLease, { key: 'first' }),
      second && createElement(BackdropLease, { key: 'second' }));
    await act(async () => { root.render(render(true, false)); });
    expect(document.querySelectorAll('.shared-modal-blur')).toHaveLength(1);
    await act(async () => { root.render(render(true, true)); });
    expect(document.querySelectorAll('.shared-modal-blur')).toHaveLength(1);
    await act(async () => { root.render(render(false, true)); });
    expect(document.querySelectorAll('.shared-modal-blur')).toHaveLength(1);
    // A same-commit replacement must not release the new surface's lease.
    await act(async () => { root.render(render(true, false)); });
    expect(document.querySelectorAll('.shared-modal-blur')).toHaveLength(1);
    await act(async () => { root.render(render(false, false)); });
    expect(document.querySelectorAll('.shared-modal-blur')).toHaveLength(0);
    await act(async () => root.unmount()); host.remove();
  });
  it('leases the stable blur for search, gooey and standard modals', () => {
    const read = (file: string) => readFileSync(`apps/desktop/src/${file}`, 'utf8');
    for (const file of ['App.tsx', 'components/ui/gooey-modal.tsx', 'components/ui/modal.tsx']) expect(read(file)).toContain('<BackdropLease />');
    const css = read('styles.css');
    expect(css).toMatch(/\.shared-modal-blur\s*\{[^}]*backdrop-filter: blur\(14px\)/s);
    expect(css).toContain(':root[data-power="power-saver"] *');
  });
});
