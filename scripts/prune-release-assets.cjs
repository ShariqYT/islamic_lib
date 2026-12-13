#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
// Remove assets from previously published releases only after the actual latest
// release has all three expected installers and the manifest. Never delete releases or tags.
const { execFileSync } = require('node:child_process');
const mongoose = require('mongoose');
const { connect, snapshotAsset, platform } = require('./snapshot-release-downloads.cjs');

function requiredFor(tag) {
  const match = /^v(\d+\.\d+\.\d+)$/.exec(tag);
  if (!match) throw new Error('Expected a stable vX.Y.Z tag; no assets removed.');
  return ['IslamicLib-Tauri-Android-latest.apk', 'IslamicLib-Windows.msi', 'IslamicLib-Windows-Setup.exe', 'latest.json'];
}

function plan(latest, releases, expectedTag) {
  if (!latest || latest.draft || latest.prerelease || latest.tag_name !== expectedTag || !latest.published_at) {
    throw new Error(`${expectedTag} is not the latest published stable release; no assets removed.`);
  }
  const assets = latest.assets || [];
  const missing = requiredFor(expectedTag).filter(name => !assets.some(asset => asset.name === name && asset.state === 'uploaded' && asset.size > 0));
  if (missing.length) throw new Error(`Latest release is missing complete installers: ${missing.join(', ')}; no assets removed.`);
  const date = Date.parse(latest.published_at);
  if (!Number.isFinite(date)) throw new Error('Invalid latest release publication date; no assets removed.');
  return releases.filter(release => !release.draft && release.id !== latest.id && release.published_at && Date.parse(release.published_at) < date)
    .flatMap(release => (release.assets || []).map(asset => ({ id: asset.id, name: asset.name, tag: release.tag_name })));
}

async function cleanupTargets(targets, operations) {
  for (const asset of targets) {
    operations.recheck();
    if (platform(asset.name)) {
      const current = operations.readAsset(asset);
      if (current.id !== asset.id || current.name !== asset.name) throw new Error('Asset changed; cleanup stopped.');
      await operations.record(current, asset.tag);
    }
    operations.remove(asset);
  }
}

async function main(tag) {
  if (!tag) throw new Error('Usage: node scripts/prune-release-assets.cjs vX.Y.Z');
  const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  const repo = process.env.GITHUB_REPOSITORY || JSON.parse(gh('repo', 'view', '--json', 'nameWithOwner')).nameWithOwner;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Invalid repository name.');
  const latest = () => JSON.parse(gh('api', `repos/${repo}/releases/latest`));
  // Manual paging works with older gh versions that do not support --slurp.
  const releases = [];
  for (let page = 1; ; page++) {
    const batch = JSON.parse(gh('api', `repos/${repo}/releases?per_page=100&page=${page}`));
    if (!Array.isArray(batch)) throw new Error('Unexpected releases response; no assets removed.');
    releases.push(...batch);
    if (batch.length < 100) break;
  }
  const targets = plan(latest(), releases, tag);
  // A failed count snapshot must never be followed by deletion.
  const collection = targets.some(asset => platform(asset.name)) ? await connect() : null;
  try {
    await cleanupTargets(targets, {
      recheck: () => plan(latest(), [], tag),
      readAsset: asset => JSON.parse(gh('api', `repos/${repo}/releases/assets/${asset.id}`)),
      record: (current, assetTag) => snapshotAsset(collection, repo, current, assetTag),
      remove: asset => {
        console.log(`Removing ${asset.name} from ${asset.tag}`);
        gh('api', '--method', 'DELETE', `repos/${repo}/releases/assets/${asset.id}`);
      },
    });
  } finally { if (collection) await mongoose.disconnect(); }
  console.log(`Removed ${targets.length} old release asset(s); tags and releases remain.`);
}

if (require.main === module) {
  main(process.argv[2]).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { plan, requiredFor, cleanupTargets };
