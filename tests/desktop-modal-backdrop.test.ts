// @vitest-environment jsdom
import { act, createElement } from '../apps/desktop/node_modules/react';
import { createRoot } from '../apps/desktop/node_modules/react-dom/client';
import { AnimatePresence, motion } from '../apps/desktop/node_modules/framer-motion';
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
  it('releases blur on close even while a surface remains mounted', async () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    const root = createRoot(host);
    const render = (active: boolean) => createElement('div', null,
      createElement(SharedBackdrop), createElement(BackdropLease, { active }));
    await act(async () => { root.render(render(true)); });
    expect(document.querySelector('.shared-modal-blur')).not.toBeNull();
    await act(async () => { root.render(render(false)); });
    expect(document.querySelector('.shared-modal-blur')).toBeNull();
    await act(async () => root.unmount()); host.remove();
  });
  it('releases the blur at the start of a real presence exit', async () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    const root = createRoot(host);
    const render = (open: boolean) => createElement('div', null, createElement(SharedBackdrop),
      createElement(BackdropLease, { active: open }),
      createElement(AnimatePresence, null, open && createElement(motion.div,
        { key: 'surface', 'data-testid': 'exiting', exit: { opacity: 0, transition: { duration: 2 } } })));
    await act(async () => { root.render(render(true)); });
    expect(document.querySelector('.shared-modal-blur')).not.toBeNull();
    await act(async () => { root.render(render(false)); });
    expect(host.querySelector('[data-testid="exiting"]')).not.toBeNull();
    expect(document.querySelector('.shared-modal-blur')).toBeNull();
    await act(async () => root.unmount()); host.remove();
  });
  it('leases the stable blur for search, gooey and standard modals', () => {
    const read = (file: string) => readFileSync(`apps/desktop/src/${file}`, 'utf8');
    for (const file of ['App.tsx', 'components/ui/gooey-modal.tsx']) expect(read(file)).toContain('<BackdropLease active={open} />');
    expect(read('components/ui/modal.tsx')).toContain('<BackdropLease />');
    expect(read('components/ui/shared-backdrop.tsx')).toContain('if (!active) return');
    const css = read('styles.css');
    expect(css).toMatch(/\.shared-modal-blur\s*\{[^}]*backdrop-filter: blur\(14px\)/s);
    expect(css).toContain(':root[data-power="power-saver"] *');
  });
});
