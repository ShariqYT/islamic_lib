import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('themed choice controls', () => {
  it('does not reintroduce browser select menus in mobile React screens', () => {
    const directory = new URL('./', import.meta.url);
    const offenders = readdirSync(directory).filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx')).filter((name) => /<select\b/i.test(readFileSync(new URL(name, directory), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
