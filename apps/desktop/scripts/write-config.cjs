"use strict";

/**
 * Writes config.json with the site URL baked into the packaged app.
 * Set ISLAMICLIB_WEB_URL to the production origin before packaging
 * (GitHub Actions does this from the repository variable of the same
 * name). Without it, the placeholder in the committed config.json is
 * kept — replace it for anything you distribute.
 */

const fs = require("node:fs");
const path = require("node:path");

const configPath = path.join(__dirname, "..", "config.json");
const fromEnv = (process.env.ISLAMICLIB_WEB_URL ?? "").trim().replace(/\/+$/, "");

if (!fromEnv) {
  console.log("[write-config] ISLAMICLIB_WEB_URL not set; keeping committed config.json");
  process.exit(0);
}

fs.writeFileSync(configPath, `${JSON.stringify({ webUrl: fromEnv }, null, 2)}\n`);
console.log(`[write-config] webUrl = ${fromEnv}`);
