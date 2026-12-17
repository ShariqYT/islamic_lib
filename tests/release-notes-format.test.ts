import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { validate } = createRequire(import.meta.url)('../scripts/check-release-notes.cjs');

describe('release notes format', () => {
  it('accepts the current notes', () => expect(validate('1.2.0', readFileSync('RELEASE_NOTES_v1.2.0.md', 'utf8'))).toEqual([]));
  it('rejects missing sections, incorrect ordering and invalid versions', () => {
    expect(validate('1.2.0', '## IslamicLib v1.2.0')).not.toEqual([]);
    expect(validate('1.2', '')).not.toEqual([]);
    const text = readFileSync('RELEASE_NOTES_v1.2.0.md', 'utf8');
    expect(validate('1.2.0', text.replace('### Downloads & Installers', '### Other'))).not.toEqual([]);
  });
});
