import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('Android update connectivity', () => {
  it('permits the exact GitHub API origin used by the update checker', () => {
    const config = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
    const connect = config.app.security.csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('connect-src '));
    expect(connect.split(/\s+/)).toContain('https://api.github.com');
    expect(connect.split(/\s+/)).not.toContain('*');
  });
});
