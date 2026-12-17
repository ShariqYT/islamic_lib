// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { PasswordInput } from '@/app/ui/password-input';

describe('account password control', () => {
  afterEach(() => { document.body.innerHTML = ''; });
  it('starts masked and toggles visibility without clearing the value', async () => {
    const host = document.createElement('div'); document.body.append(host);
    const root = createRoot(host);
    await act(async () => root.render(createElement(PasswordInput, { id: 'password', name: 'password', defaultValue: 'secret', autoComplete: 'current-password' })));
    const input = host.querySelector('input')!;
    const button = host.querySelector('button')!;
    expect(input.type).toBe('password');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-label')).toBe('Show password');
    await act(async () => button.click());
    expect(input.type).toBe('text');
    expect(input.value).toBe('secret');
    expect(button.getAttribute('aria-label')).toBe('Hide password');
    await act(async () => root.unmount());
  });
});
