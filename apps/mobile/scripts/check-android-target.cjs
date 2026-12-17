#!/usr/bin/env node
// Inspect the active rustup toolchain from the Tauri directory, where Cargo runs.
const { spawnSync } = require('node:child_process');
const TARGET = 'aarch64-linux-android';
function checkTarget(run = spawnSync) {
  const result = run(process.platform === 'win32' ? 'rustup.exe' : 'rustup', ['target', 'list', '--installed'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) {
    return { ok: false, error: `Could not list Rust targets: ${result.error?.message || result.stderr?.trim() || `exit ${result.status}`}` };
  }
  if (!(result.stdout || '').split(/\r?\n/).some((line) => line.trim() === TARGET)) {
    return { ok: false, error: `The active Rust toolchain is missing ${TARGET}. Run rustup target add ${TARGET} from apps/mobile/src-tauri.` };
  }
  return { ok: true };
}
if (require.main === module) {
  const result = checkTarget();
  if (!result.ok) { console.error(`ERROR: ${result.error}`); process.exitCode = 1; }
  else console.log(`Rust target ${TARGET} is installed.`);
}
module.exports = { checkTarget };
