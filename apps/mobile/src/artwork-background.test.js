import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
it('uses artwork and neutral contrast rather than theme surface colors for the player backdrop', () => {
  const styles = css.slice(css.indexOf('/* Artwork background is mixed only'), css.indexOf('/* Clip visual frames'));
  expect(styles).toContain('--artwork-color');
  expect(styles).toContain('--artwork-neutral');
  expect(styles).not.toMatch(/var\(--(?:bg|surface|accent)/);
});
