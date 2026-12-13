// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';

it('renders the mobile app with shared desktop hooks', async () => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }) });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  document.body.innerHTML = '<div id="root"></div>';
  await import('./main');
  await vi.waitFor(() => expect(document.querySelector('#root')?.textContent).toContain('Islamic'), { timeout: 3000 });
});
