#!/usr/bin/env node
// Kept outside the batch file: cmd.exe delayed expansion corrupts JavaScript
// inequality operators containing exclamation marks, even inside double quotes.
const fs = require('node:fs');
const path = require('node:path');

function check(version, root = process.cwd()) {
  if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
    throw new Error('Expected a stable release version in X.Y.Z format.');
  }
  const readVersion = (name) => {
    const filename = path.join(root, 'apps', name, 'src-tauri', 'tauri.conf.json');
    const value = JSON.parse(fs.readFileSync(filename, 'utf8')).version;
    if (typeof value !== 'string') throw new Error(`Missing ${name} Tauri version.`);
    return value;
  };
  const desktop = readVersion('desktop');
  const mobile = readVersion('mobile');
  if (desktop !== version || mobile !== version) {
    throw new Error(`App configuration versions must match ${version} (desktop: ${desktop}, Android: ${mobile}).`);
  }
  return { desktop, mobile };
}

if (require.main === module) {
  try {
    check(process.argv[2]);
    console.log(`App configuration versions match ${process.argv[2]}.`);
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 1;
  }
}
module.exports = { check };
