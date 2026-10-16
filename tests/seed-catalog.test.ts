import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { instrumentationValues, moodValues } from "@/lib/catalog/sound";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";
import { catalogLanguages } from "@/lib/validation/catalog";
// Plain ES module shared with the seed script (scripts/seed-catalog.mjs).
import { lyricTextsFor, seedInstrumentation, seedLanguages, seedMoods, validateCatalogSeed } from "../scripts/seed/validate-catalog.mjs";

type SeedLine = { text: string; transliteration: string; translation: string };
type SeedTrack = { slug: string; title: string; language: string; credits: string; source: string; moods: string[]; instrumentation: string; lines: SeedLine[] };
const seed = JSON.parse(readFileSync(path.join(process.cwd(), "scripts/seed/islamic-catalog.json"), "utf8")) as { artists: unknown[]; tracks: SeedTrack[] };
const track = (slug: string) => seed.tracks.find((item) => item.slug === slug)!;

describe("starter catalog seed", () => {
  it("passes validation", () => {
    expect(validateCatalogSeed(seed)).toEqual([]);
    expect(seed.tracks.length).toBeGreaterThanOrEqual(15);
  });

  it("uses exactly the app's languages, moods and instrumentation values", () => {
    expect(seedLanguages).toEqual([...catalogLanguages]);
    expect(seedMoods).toEqual([...moodValues]);
    expect(seedInstrumentation).toEqual([...instrumentationValues]);
  });

  it("cites a source for every text and keeps every track vocals-only", () => {
    for (const item of seed.tracks) {
      expect(item.credits, item.slug).toMatch(/\S/);
      expect(item.source, item.slug).toMatch(/\S/);
      expect(item.instrumentation, item.slug).toBe("VOCALS_ONLY");
    }
    expect(track("durood-e-ibrahimi").credits).toContain("Sahih al-Bukhari 3370");
    expect(track("dua-at-iftar").credits).toContain("Abi Dawud 2357");
    expect(track("laylat-al-qadr-dua").credits).toContain("Tirmidhi 3513");
    expect(track("the-four-most-beloved-words").credits).toContain("Sahih Muslim 2137");
  });

  it("uses the Hanafi wording of the Eid takbir (Allahu akbar twice at the start)", () => {
    const takbir = track("takbir-of-eid-hanafi");
    expect(takbir.moods).toEqual(["EID"]);
    expect(takbir.lines[0].text.match(/أَكْبَرُ/g)).toHaveLength(2);
    expect(takbir.lines.at(-1)?.text).toBe("وَلِلَّهِ الْحَمْدُ");
    expect(takbir.lines.map((line) => line.text).join(" ").match(/أَكْبَرُ/g)).toHaveLength(4);
  });

  it("stores one translation per lyric line so the player can pair them", () => {
    for (const item of seed.tracks) {
      const { unsyncedText, unsyncedTranslation } = lyricTextsFor(item) as { unsyncedText: string; unsyncedTranslation: string };
      const parsed = parseSubmissionLyrics(unsyncedText, unsyncedTranslation, 180);
      expect(parsed.lines, item.slug).toHaveLength(item.lines.length);
      expect(parsed.lines.map((line) => line.translation), item.slug).toEqual(item.lines.map((line) => line.translation));
      expect(parsed.unsyncedTranslation, item.slug).toBeUndefined();
    }
  });
});
