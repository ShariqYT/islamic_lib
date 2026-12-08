#!/usr/bin/env node
/**
 * Preflight check for the native builds: does node_modules actually match
 * package.json?
 *
 * Why this exists: Gradle runs `createReleaseExpoConfig` (and the equivalent
 * debug task) which loads app.json config plugins. If a dependency was added to
 * package.json but `npm install` was never re-run, the build dies three minutes
 * in, deep inside a Gradle task, with:
 *
 *   PluginError: Failed to resolve plugin for module "expo-location" relative to
 *   "<project>". Do you have node modules installed?
 *
 * That message names the plugin but not the cause (a stale install), and it
 * arrives after the whole Android project has been configured. This script says
 * it up front, in one second, and tells you the exact command to fix it.
 *
 * It also catches the two silent variants of the same problem:
 *   - an installed version that no longer satisfies package.json (e.g. a major
 *     bump that needs a re-install), and
 *   - a package.json that has drifted from package-lock.json, which means the
 *     next `npm install` will install something different from what was tested.
 *
 * Exit codes: 0 = fine, 1 = stale or inconsistent install.
 */

const fs = require("fs");
const path = require("path");

const root = process.cwd();
const problems = [];

function readJSON(file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
}

function readJSONOrNull(file) {
  try {
    return readJSON(file);
  } catch {
    return null;
  }
}

const pkg = readJSON("package.json");
const deps = { ...(pkg.dependencies || {}) };
const devDeps = { ...(pkg.devDependencies || {}) };

// semver ships with the Expo/RN toolchain, so it is always present by the time
// this runs. Without it we degrade to a plain "is it installed" check.
let semver = null;
try {
  semver = require(path.join(root, "node_modules", "semver"));
} catch {
  semver = null;
}

// 1. Every declared dependency must be present, at a satisfying version.
const missing = [];
const mismatched = [];

for (const [name, range] of Object.entries(deps)) {
  const installed = readJSONOrNull(path.join("node_modules", name, "package.json"));
  if (!installed) {
    missing.push(name);
    continue;
  }
  if (semver && !range.startsWith("file:") && !range.startsWith("link:")) {
    if (!semver.satisfies(installed.version, range, { includePrerelease: true })) {
      mismatched.push(`${name}@${installed.version} (package.json wants ${range})`);
    }
  }
}

// devDependencies only need to exist (a stale devDep rarely breaks Gradle), but
// a missing one still means the tree is not what package.json describes.
for (const name of Object.keys(devDeps)) {
  if (!readJSONOrNull(path.join("node_modules", name, "package.json"))) {
    missing.push(`${name} (devDependency)`);
  }
}

if (missing.length) {
  problems.push(
    `missing from node_modules: ${missing.join(", ")}`
  );
}
if (mismatched.length) {
  problems.push(`installed but not satisfying package.json: ${mismatched.join("; ")}`);
}

// 2. Every bare-name config plugin in app.json must resolve. This is the check
//    that reproduces the exact failure Gradle hits at createReleaseExpoConfig.
const appJson = readJSONOrNull("app.json");
const plugins = (appJson && appJson.expo && appJson.expo.plugins) || [];
const unresolvedPlugins = [];

for (const entry of plugins) {
  const ref = Array.isArray(entry) ? entry[0] : entry;
  if (typeof ref !== "string") continue;
  // Skip relative/absolute paths and plugin subpaths of local files — only bare
  // package references go through node_modules resolution.
  if (ref.startsWith(".") || ref.startsWith("/") || /^[A-Za-z]:/.test(ref)) continue;
  const name = ref.startsWith("@") ? ref.split("/").slice(0, 2).join("/") : ref.split("/")[0];
  const pluginDir = path.join(root, "node_modules", name);
  if (!fs.existsSync(pluginDir)) {
    unresolvedPlugins.push(ref);
  }
}

if (unresolvedPlugins.length) {
  problems.push(
    `config plugin(s) in app.json that cannot resolve: ${unresolvedPlugins.join(", ")}`
  );
}

// 3. package-lock.json must describe the same direct dependencies as
//    package.json, otherwise `npm ci` and `npm install` disagree about the tree.
const lock = readJSONOrNull("package-lock.json");
if (lock && lock.packages && lock.packages[""]) {
  const lockedDeps = { ...(lock.packages[""].dependencies || {}) };
  const drift = Object.entries(deps)
    .filter(([name, range]) => lockedDeps[name] !== range)
    .map(([name, range]) => `${name} (package.json ${range}, lockfile ${lockedDeps[name] || "absent"})`);
  const extra = Object.keys(lockedDeps).filter((name) => !(name in deps));
  if (drift.length) {
    problems.push(`package-lock.json out of date for: ${drift.join("; ")}`);
  }
  if (extra.length) {
    problems.push(
      `package-lock.json lists dependencies that package.json no longer has: ${extra.join(", ")}`
    );
  }
}

if (problems.length) {
  console.error("");
  console.error("  [X] node_modules does not match package.json:");
  for (const p of problems) console.error(`      - ${p}`);
  console.error("");
  console.error("  Fix it with a single command:");
  console.error("");
  console.error("      cd apps\\mobile-rn && npm install");
  console.error("");
  console.error("  Do NOT delete package-lock.json or install with pnpm/yarn: this app");
  console.error("  pins react-native-reanimated 4.8.1 + react-native-worklets 0.13.2");
  console.error("  through package-lock.json, and a different resolver breaks the build.");
  console.error("");
  console.error("  Then re-run this build script.");
  process.exit(1);
}

const checked = Object.keys(deps).length + Object.keys(devDeps).length;
const pluginNote = plugins.length ? `, ${plugins.length} config plugin(s) resolve` : "";
console.log(
  `    node_modules OK: ${checked} declared packages present${pluginNote}, lockfile in sync`
);
