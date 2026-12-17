#!/usr/bin/env node
/**
 * Synchronizes the app version across Web, Windows Desktop (Tauri), and Android (Tauri).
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

replaceInFile("lib/releases.ts", /export const FALLBACK_RELEASE_VERSION = "[^"]+";/, `export const FALLBACK_RELEASE_VERSION = "${rawVersion}";`);

// 2. Desktop version files
replaceInFile(
  "apps/desktop/src/lib/version.ts",
  /export const APP_VERSION = ["'][^"']+["'];/,
  `export const APP_VERSION = "${rawVersion}";`
);
updateJson("apps/desktop/package.json", (j) => {
  j.version = rawVersion;
});
updateJson("apps/desktop/package-lock.json", (j) => { j.version = rawVersion; if (j.packages?.[""]) j.packages[""].version = rawVersion; });
updateJson("apps/desktop/src-tauri/tauri.conf.json", (j) => {
  j.version = rawVersion;
});
replaceInFile(
  "apps/desktop/src-tauri/Cargo.toml",
  /^version\s*=\s*"[^"]+"/m,
  `version = "${rawVersion}"`
);

// 3. Android Tauri versions. Keep the npm lock and Cargo lock in sync.
updateJson("apps/mobile/package.json", (j) => { j.version = rawVersion; });
updateJson("apps/mobile/package-lock.json", (j) => { j.version = rawVersion; if (j.packages?.[""]) j.packages[""].version = rawVersion; });
updateJson("apps/mobile/src-tauri/tauri.conf.json", (j) => { j.version = rawVersion; });
replaceInFile("apps/mobile/src-tauri/Cargo.toml", /^version\s*=\s*"[^"]+"/m, `version = "${rawVersion}"`);
replaceInFile("apps/mobile/src-tauri/Cargo.lock", /(name = "islamiclib-mobile"\nversion = ")[^"]+("\n)/, (_match, prefix, suffix) => `${prefix}${rawVersion}${suffix}`);
console.log(`\nSynchronized Web, Desktop, and Tauri Android versions to v${rawVersion}.`);
