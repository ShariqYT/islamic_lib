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

/** Markers are hints, not proof of the installers' provenance. Old Windows
 * build scripts could append whitespace before the shell's || operator. */
function checkMarkers(version, root = process.cwd()) {
  if (!/^\d+\.\d+\.\d+$/.test(version || '')) throw new Error('Expected a stable release version in X.Y.Z format.');
  for (const [label, name] of [['Windows', 'windows-build-version.txt'], ['Android', 'tauri-android-build-version.txt']]) {
    const file = path.join(root, 'dist-releases', name);
    const marker = fs.readFileSync(file, 'utf8').trim();
    if (marker !== version) {
      const observed = marker.length > 80 ? `${marker.slice(0, 80)}…` : marker;
      throw new Error(`${label} installer marker does not match ${version} (found ${JSON.stringify(observed)}). Verify the build and rebuild if necessary.`);
    }
  }
}

if (require.main === module) {
  try {
    check(process.argv[2]);
    if (process.argv[3] === '--markers') {
      checkMarkers(process.argv[2]);
      console.log(`Build markers match ${process.argv[2]}.`);
    } else if (process.argv.length > 3) {
      throw new Error('Unexpected arguments.');
    } else {
      console.log(`App configuration versions match ${process.argv[2]}.`);
    }
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 1;
  }
}
module.exports = { check, checkMarkers };
