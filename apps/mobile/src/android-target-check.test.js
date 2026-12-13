import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
const { checkTarget } = createRequire(import.meta.url)('../scripts/check-android-target.cjs');
describe('Android Rust target preflight', () => {
  it('accepts exact target lines with either Windows or Unix line endings', () => {
    for (const newline of ['\r\n', '\n']) expect(checkTarget(() => ({ status: 0, stdout: `x86_64-pc-windows-msvc${newline}aarch64-linux-android${newline}` }))).toEqual({ ok: true });
  });
  it('rejects missing or similar target names', () => {
    expect(checkTarget(() => ({ status: 0, stdout: 'not-aarch64-linux-android\n' })).ok).toBe(false);
    expect(checkTarget(() => ({ status: 0, stdout: '' })).ok).toBe(false);
  });
  it('reports rustup execution errors rather than assuming the target is absent', () => {
    expect(checkTarget(() => ({ status: 1, stderr: 'no toolchain' })).error).toContain('no toolchain');
    expect(checkTarget(() => ({ error: new Error('not found') })).error).toContain('not found');
  });
});
