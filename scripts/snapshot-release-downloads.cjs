/* eslint-disable @typescript-eslint/no-require-imports */
// Snapshot GitHub asset counts into the website database before any destructive release operation.
const { execFileSync } = require('node:child_process');
const { loadEnvConfig } = require('@next/env');
const mongoose = require('mongoose');

function platform(name) {
  const value = (name || '').toLowerCase();
  return value.endsWith('.apk') ? 'android' : value.endsWith('.exe') ? 'windows-exe' : value.endsWith('.msi') ? 'windows-msi' : null;
}
function gh(...args) { return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); }
function repository() {
  const repo = process.env.GITHUB_REPOSITORY || JSON.parse(gh('repo', 'view', '--json', 'nameWithOwner')).nameWithOwner;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Invalid repository.');
  return repo;
}
async function connect() {
  loadEnvConfig(process.cwd());
  if (!/^mongodb(?:\+srv)?:\/\//.test(process.env.MONGODB_URI || '')) throw new Error('MONGODB_URI is required to preserve download counts; no release assets were removed or replaced.');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const collection = mongoose.connection.db.collection('releasedownloads');
  await collection.createIndex({ repo: 1, assetId: 1 }, { unique: true });
  return collection;
}
async function snapshotAsset(collection, repo, asset, tag) {
  const kind = platform(asset.name);
  if (!kind) return;
  if (!Number.isSafeInteger(asset.id) || !Number.isSafeInteger(asset.download_count) || asset.download_count < 0 || typeof tag !== 'string' || !tag) throw new Error('Missing or invalid GitHub asset count; no asset removed.');
  await collection.updateOne({ repo, assetId: asset.id }, { $set: { tag, name: asset.name, platform: kind, observedAt: new Date() }, $max: { count: asset.download_count }, $setOnInsert: { repo, assetId: asset.id } }, { upsert: true });
}
async function snapshotAll() {
  const repo = repository();
  const releases = [];
  for (let page = 1; page <= 20; page++) {
    const batch = JSON.parse(gh('api', `repos/${repo}/releases?per_page=100&page=${page}`));
    if (!Array.isArray(batch)) throw new Error('Unexpected releases response.');
    releases.push(...batch);
    if (batch.length < 100) break;
    if (page === 20) throw new Error('Too many releases to snapshot safely.');
  }
  const collection = await connect();
  try {
    for (const release of releases) for (const asset of release.assets || []) await snapshotAsset(collection, repo, asset, release.tag_name);
  } finally { await mongoose.disconnect(); }
  console.log('Release download counts saved to the database.');
}
if (require.main === module) snapshotAll().catch(error => { console.error(`ERROR: ${error.message}`); process.exitCode = 1; });
module.exports = { platform, repository, gh, connect, snapshotAsset, snapshotAll };
