#!/usr/bin/env node
// Only run inside a disposable, marked git-archive snapshot, never the checkout.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || '');
if (!fs.existsSync(path.join(root, '.islamiclib-update-test-snapshot')) || fs.existsSync(path.join(root, '.git'))) {
  throw new Error('Refusing to modify anything except a marked, isolated test snapshot.');
}
function json(file, change) {
  const p = path.join(root, file);
  const obj = JSON.parse(fs.readFileSync(p, 'utf8'));
  change(obj);
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n');
}
function replace(file, before, after) {
  const p = path.join(root, file);
  const text = fs.readFileSync(p, 'utf8');
  if (!text.includes(before) || text.indexOf(before) !== text.lastIndexOf(before)) {
    throw new Error(`Expected exactly one version declaration in ${file}.`);
  }
  fs.writeFileSync(p, text.replace(before, after));
}
for (const app of ['desktop', 'mobile-rn']) {
  json(`apps/${app}/package.json`, p => { if (p.version !== '1.2.0') throw new Error('Unexpected source version.'); p.version = '1.1.0'; });
  json(`apps/${app}/package-lock.json`, p => {
    if (p.version !== '1.2.0' || p.packages[''].version !== '1.2.0') throw new Error('Unexpected lockfile version.');
    p.version = '1.1.0'; p.packages[''].version = '1.1.0';
  });
}
json('apps/desktop/src-tauri/tauri.conf.json', p => { if (p.version !== '1.2.0') throw new Error('Unexpected desktop version.'); p.version = '1.1.0'; });
json('apps/mobile-rn/app.json', p => {
  if (p.expo.version !== '1.2.0' || p.expo.android.versionCode !== 3) throw new Error('Unexpected Android version.');
  p.expo.version = '1.1.0'; p.expo.android.versionCode = 2;
});
replace('apps/desktop/src-tauri/Cargo.toml', 'version = "1.2.0"', 'version = "1.1.0"');
replace('apps/desktop/src-tauri/Cargo.lock', 'name = "islamiclib-desktop"\nversion = "1.2.0"', 'name = "islamiclib-desktop"\nversion = "1.1.0"');
replace('apps/desktop/src/lib/version.ts', 'APP_VERSION = "1.2.0"', 'APP_VERSION = "1.1.0"');
replace('apps/mobile-rn/src/updater.ts', "APP_VERSION = '1.2.0'", "APP_VERSION = '1.1.0'");
console.log('Prepared v1.1.0 test-only version with the current updater. No production files were changed.');
