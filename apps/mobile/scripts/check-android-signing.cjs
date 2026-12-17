#!/usr/bin/env node
// Validate locally without printing the keystore path or any signing secrets.
const fs = require('node:fs');

function checkSigning(env = process.env, filesystem = fs) {
  const keystore = env.ISLAMICLIB_ANDROID_KEYSTORE;
  if (!keystore || !keystore.trim()) return { ok: false, error: 'Set ISLAMICLIB_ANDROID_KEYSTORE to the full path of your keystore file.' };
  if (keystore.includes('"')) return { ok: false, error: 'The keystore path contains quotation marks. Set the environment variable to the path itself, without surrounding quotes.' };
  if (keystore !== keystore.trim()) return { ok: false, error: 'The keystore path has leading or trailing spaces. Remove them and try again.' };
  try {
    if (!filesystem.statSync(keystore).isFile()) return { ok: false, error: 'ISLAMICLIB_ANDROID_KEYSTORE must point to a keystore file, not a folder. Include the filename and extension.' };
    filesystem.accessSync(keystore, fs.constants.R_OK);
  } catch (error) {
    if (error && (error.code === 'EACCES' || error.code === 'EPERM')) return { ok: false, error: 'The keystore file is not readable. Check file permissions.' };
    return { ok: false, error: 'The keystore file could not be found or opened. Check its full path and filename.' };
  }
  if (!env.ISLAMICLIB_ANDROID_KEY_ALIAS?.trim()) return { ok: false, error: 'Set ISLAMICLIB_ANDROID_KEY_ALIAS to your existing key alias.' };
  if (!env.ISLAMICLIB_ANDROID_STORE_PASSWORD) return { ok: false, error: 'Set ISLAMICLIB_ANDROID_STORE_PASSWORD locally.' };
  return { ok: true };
}
if (require.main === module) {
  const result = checkSigning();
  if (!result.ok) { console.error(`ERROR: ${result.error}`); process.exitCode = 1; }
  else console.log('Signing keystore file is accessible.');
}
module.exports = { checkSigning };
