#!/usr/bin/env node
// Keep future release notes consistent with the existing v1.x format.
const fs = require('node:fs');
function validate(version, content) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) return ['Expected a stable X.Y.Z version.'];
  const sections = [
    `## IslamicLib v${version} — Official Production Release (Web, Windows Desktop & Android)`,
    '### Downloads & Installers', '### Availability & Verification',
    `### What's New in v${version}`, '### Built By',
  ];
  let previous = -1;
  const errors = [];
  for (const section of sections) {
    const at = content.indexOf(section);
    if (at < 0) errors.push(`Missing: ${section}`);
    else if (at <= previous) errors.push(`Out of order: ${section}`);
    else previous = at;
  }
  return errors;
}
if (require.main === module) {
  const version = (process.argv[2] || '').replace(/^v/, '');
  const path = `RELEASE_NOTES_v${version}.md`;
  try {
    const errors = validate(version, fs.readFileSync(path, 'utf8'));
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(`Release notes format OK: ${path}`);
  } catch (e) { console.error(`Release notes check failed: ${e.message}`); process.exitCode = 1; }
}
module.exports = { validate };
