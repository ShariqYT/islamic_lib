// Prevent staging an APK under a version that its generated Android project does not use.
const fs = require('node:fs');
const app = require('../app.json').expo;
const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
const name = gradle.match(/\bversionName\s+["']([^"']+)["']/)?.[1];
const code = gradle.match(/\bversionCode\s+(\d+)/)?.[1];
if (name !== app.version || Number(code) !== app.android.versionCode) {
  console.error(`ERROR: Android native version ${name || '(unknown)'} / ${code || '(unknown)'} does not match app.json ${app.version} / ${app.android.versionCode}.`);
  console.error('Back up manual native changes, then run: npx expo prebuild --platform android --no-install --clean');
  process.exit(1);
}
console.log(`    Native Android version verified: ${name} (versionCode ${code})`);
