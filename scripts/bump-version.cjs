#!/usr/bin/env node
/**
 * Synchronizes the app version across Web, Windows Desktop (Tauri), and Android (Expo/RN).
 * Usage: node scripts/bump-version.cjs <version>
 * Example: node scripts/bump-version.cjs 1.0.1
 */
const fs = require("fs");
const path = require("path");

const rawVersion = (process.argv[2] || "").trim().replace(/^[vV]/, "");
if (!/^\d+\.\d+\.\d+$/.test(rawVersion)) {
  console.error("Usage: node scripts/bump-version.cjs <major.minor.patch> (e.g. 1.0.1)");
  process.exit(1);
}

const [maj, min, pat] = rawVersion.split(".").map((n) => parseInt(n, 10));
const versionCode = maj * 10000 + min * 100 + pat;
const root = path.resolve(__dirname, "..");

function updateJson(relPath, mutator) {
  const full = path.join(root, relPath);
  if (!fs.existsSync(full)) return;
  const obj = JSON.parse(fs.readFileSync(full, "utf8"));
  mutator(obj);
  fs.writeFileSync(full, JSON.stringify(obj, null, 2) + "\n", "utf8");
  console.log(`  [updated] ${relPath} -> ${rawVersion}`);
}

function replaceInFile(relPath, regex, replacement) {
  const full = path.join(root, relPath);
  if (!fs.existsSync(full)) return;
  const before = fs.readFileSync(full, "utf8");
  const after = before.replace(regex, replacement);
  if (after !== before) {
    fs.writeFileSync(full, after, "utf8");
  }
  console.log(`  [updated] ${relPath} -> ${rawVersion}`);
}

// 1. public/releases/latest.json & root package.json
updateJson("package.json", (j) => {
  j.version = rawVersion;
});
updateJson("public/releases/latest.json", (j) => {
  j.version = rawVersion;
  j.tagName = `v${rawVersion}`;
  j.name = `IslamicLib v${rawVersion} \u2014 Official Production Release (Windows & Android)`;
});

// 2. Desktop version files
replaceInFile(
  "apps/desktop/src/lib/version.ts",
  /export const APP_VERSION = ["'][^"']+["'];/,
  `export const APP_VERSION = "${rawVersion}";`
);
updateJson("apps/desktop/package.json", (j) => {
  j.version = rawVersion;
});
updateJson("apps/desktop/src-tauri/tauri.conf.json", (j) => {
  j.version = rawVersion;
});
replaceInFile(
  "apps/desktop/src-tauri/Cargo.toml",
  /^version\s*=\s*"[^"]+"/m,
  `version = "${rawVersion}"`
);

// 3. Android version files
replaceInFile(
  "apps/mobile-rn/src/updater.ts",
  /export const APP_VERSION = ['"][^'"]+['"];/,
  `export const APP_VERSION = '${rawVersion}';`
);
updateJson("apps/mobile-rn/package.json", (j) => {
  j.version = rawVersion;
});
updateJson("apps/mobile-rn/app.json", (j) => {
  if (j.expo) {
    j.expo.version = rawVersion;
    if (j.expo.android) {
      j.expo.android.versionCode = versionCode;
    }
  }
});

console.log(`\nSuccessfully synchronized all Desktop, Android, and Release version files to v${rawVersion} (versionCode ${versionCode}).`);
