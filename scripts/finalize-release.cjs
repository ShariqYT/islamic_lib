#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
// Add a manifest derived from the published release, then prune older assets.
// This is intentionally fail-closed: installers and historical counts are never
// removed when validation, snapshotting, or manifest upload fails.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { validate } = require('./check-release-notes.cjs');
const { repository } = require('./snapshot-release-downloads.cjs');

function main(tag) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag || '')) throw new Error('Usage: node scripts/finalize-release.cjs vX.Y.Z');
  const repo = repository();
  const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  const latest = () => JSON.parse(gh('api', `repos/${repo}/releases/latest`));
  const validateRelease = (release) => {
    if (release.tag_name !== tag || release.draft || release.prerelease || !release.published_at) {
      throw new Error(`${tag} is not the latest published stable release; older assets were not removed.`);
    }
    const errors = validate(tag.slice(1), release.body || '');
    if (errors.length) throw new Error(`Invalid published release notes: ${errors.join('; ')}`);
    for (const name of ['IslamicLib-Windows-Setup.exe', 'IslamicLib-Windows.msi', 'IslamicLib-Tauri-Android-latest.apk']) {
      if (!(release.assets || []).some(asset => asset.name === name && asset.state === 'uploaded' && asset.size > 0)) {
        throw new Error(`Missing or incomplete ${name}; older assets were not removed.`);
      }
    }
  };
  const installerFingerprint = (release) => JSON.stringify((release.assets || [])
    .filter(asset => ['IslamicLib-Windows-Setup.exe', 'IslamicLib-Windows.msi', 'IslamicLib-Tauri-Android-latest.apk'].includes(asset.name))
    .map(asset => [asset.name, asset.id, asset.size, asset.state]).sort((a, b) => a[0].localeCompare(b[0])));
  const release = latest();
  validateRelease(release);
  // Keep a snapshot even if an existing manifest is about to be replaced.
  execFileSync(process.execPath, [path.join(__dirname, 'snapshot-release-downloads.cjs')], { stdio: 'inherit', env: { ...process.env, GITHUB_REPOSITORY: repo } });
  const beforeUpload = latest();
  validateRelease(beforeUpload);
  if (beforeUpload.id !== release.id || beforeUpload.body !== release.body || installerFingerprint(beforeUpload) !== installerFingerprint(release)) throw new Error('Release changed during finalization; retry.');
  const manifest = {
    version: tag.slice(1), tagName: tag, name: release.name || `IslamicLib ${tag}`,
    publishedAt: release.published_at, notes: release.body,
    windowsExeName: 'IslamicLib-Windows-Setup.exe', windowsMsiName: 'IslamicLib-Windows.msi',
    androidApkName: 'IslamicLib-Tauri-Android-latest.apk',
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'islamiclib-release-'));
  try {
    const file = path.join(dir, 'latest.json');
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    execFileSync('gh', ['release', 'upload', tag, file, '--repo', repo, '--clobber'], { stdio: 'inherit' });
    const afterUpload = latest();
    validateRelease(afterUpload);
    if (afterUpload.id !== release.id || afterUpload.body !== release.body || installerFingerprint(afterUpload) !== installerFingerprint(release) ||
        !(afterUpload.assets || []).some(asset => asset.name === 'latest.json' && asset.state === 'uploaded' && asset.size > 0)) {
      throw new Error('Release changed or manifest upload was not confirmed; older assets were not removed.');
    }
    execFileSync(process.execPath, [path.join(__dirname, 'prune-release-assets.cjs'), tag], { stdio: 'inherit', env: { ...process.env, GITHUB_REPOSITORY: repo } });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(`Finalized ${tag}: release notes included in latest.json and older release assets cleaned up.`);
}

if (require.main === module) {
  try { main(process.argv[2]); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { main };
