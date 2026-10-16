#!/usr/bin/env node
/**
 * Regenerates public/quran-words/{surah}.json — word-by-word transliteration and English meanings —
 * from the quran.com word data packaged as @kmaslesa/holy-quran-word-by-word-full-data (ISC).
 *
 *   node scripts/build-quran-words.mjs [path/to/data.json]
 *
 * Without a path the package is fetched with `npm pack` into a temporary folder (nothing is installed).
 * Output per surah: { "surah": n, "verses": [[["bis'mi","In (the) name"], …], …] } — verse i at index i - 1.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const packageSpec = "@kmaslesa/holy-quran-word-by-word-full-data@1.0.6";
let dataPath = process.argv[2];
if (!dataPath) {
  const folder = mkdtempSync(path.join(tmpdir(), "quran-words-"));
  const tarball = execFileSync("npm", ["pack", packageSpec, "--silent"], { cwd: folder, encoding: "utf8" }).trim().split("\n").pop();
  execFileSync("tar", ["-xzf", tarball], { cwd: folder });
  dataPath = path.join(folder, "package", "data.json");
}

const pages = JSON.parse(readFileSync(dataPath, "utf8"));
const bySurah = new Map();
for (const page of pages) {
  for (const ayah of page.ayahs ?? []) {
    for (const word of ayah.words ?? []) {
      if (word.char_type_name !== "word" || !word.parentAyahVerseKey) continue;
      const [surah, verse] = word.parentAyahVerseKey.split(":").map(Number);
      if (!bySurah.has(surah)) bySurah.set(surah, new Map());
      const verses = bySurah.get(surah);
      if (!verses.has(verse)) verses.set(verse, []);
      verses.get(verse).push([word.position, (word.transliteration?.text ?? "").trim(), (word.translation?.text ?? "").replace(/\s+/g, " ").trim()]);
    }
  }
}

const outputDirectory = path.join(process.cwd(), "public", "quran-words");
mkdirSync(outputDirectory, { recursive: true });
let total = 0;
for (let surah = 1; surah <= 114; surah += 1) {
  const verses = bySurah.get(surah);
  if (!verses) throw new Error(`Surah ${surah} is missing from the source data.`);
  const count = Math.max(...verses.keys());
  const list = Array.from({ length: count }, (_, index) => (verses.get(index + 1) ?? [])
    .sort((left, right) => left[0] - right[0])
    .map(([, transliteration, meaning]) => [transliteration, meaning]));
  total += list.reduce((sum, words) => sum + words.length, 0);
  writeFileSync(path.join(outputDirectory, `${surah}.json`), JSON.stringify({ surah, verses: list }));
}
console.log(`Wrote 114 surahs (${total.toLocaleString("en")} words) to ${path.relative(process.cwd(), outputDirectory)}/`);
