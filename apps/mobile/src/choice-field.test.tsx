// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChoiceField } from './choice-field';

let root: Root;
let app: HTMLElement;
const options = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '60', label: '60 days' }, { value: '', label: 'Unavailable', disabled: true }];
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div class="app"><div id="root"></div></div>';
  app = document.querySelector('.app')!;
  root = createRoot(document.getElementById('root')!);
});
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; });

describe('custom choice field', () => {
  it('opens in a modal, focuses the selected choice, navigates and selects', async () => {
    const onChange = vi.fn();
    await act(async () => root.render(<ChoiceField label="Days" value="30" options={options} onChange={onChange}/>));
    const trigger = app.querySelector<HTMLButtonElement>('.choice-trigger')!;
    trigger.focus();
    await act(async () => trigger.click());
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog).toBeTruthy();
    expect(app.inert).toBe(true);
    expect(document.activeElement?.textContent).toContain('30 days');
    expect(dialog.querySelector('[aria-selected="true"]')?.textContent).toContain('30 days');
    expect(dialog.querySelector<HTMLButtonElement>('[disabled]')?.textContent).toContain('Unavailable');
    await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    expect(document.activeElement?.textContent).toContain('60 days');
    await act(async () => (document.activeElement as HTMLButtonElement).click());
    expect(onChange).toHaveBeenCalledWith('60');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(Boolean(app.inert)).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });
  it('closes with Escape without changing the value', async () => {
    const onChange = vi.fn();
    await act(async () => root.render(<ChoiceField label="Days" value="7" options={options} onChange={onChange}/>));
    await act(async () => app.querySelector<HTMLButtonElement>('.choice-trigger')!.click());
    await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
  it('groups options while preserving selection and keyboard navigation', async () => {
    const onChange = vi.fn();
    const grouped = [{ value: 'a', group: 'Fajr', label: 'Sunnah', displayLabel: 'Fajr Sunnah' }, { value: 'b', group: 'Dhuhr', label: 'Fard', displayLabel: 'Dhuhr Fard' }];
    await act(async () => root.render(<ChoiceField label="Prayer" value="a" options={grouped} onChange={onChange}/>));
    expect(app.querySelector('.choice-trigger')?.textContent).toContain('Fajr Sunnah');
    await act(async () => app.querySelector<HTMLButtonElement>('.choice-trigger')!.click());
    expect([...document.querySelectorAll('[role="group"]')].map((group) => group.getAttribute('aria-label'))).toEqual(['Fajr', 'Dhuhr']);
    await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    expect(document.activeElement?.textContent).toContain('Fard');
    await act(async () => (document.activeElement as HTMLButtonElement).click());
    expect(onChange).toHaveBeenCalledWith('b');
  });

});
