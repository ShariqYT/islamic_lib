import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { prayerClips, prayerTour } from "@/lib/worship/prayer-audio";
import { buildRakahs, findPrayerGuide, prayerGuides } from "@/lib/worship/prayer-guides";
import { quranReciters, quranReciter, isQuranReciter } from "@/lib/quran/reciters";
import { recitationUrl } from "@/lib/quran/meta";

describe("published recitations for prayer learning", () => {
  it("uses the selected edition and its published bitrate for every Quran clip", () => {
    expect(quranReciters).toHaveLength(5);
    for (const reciter of quranReciters) {
      for (const name of ["Qiyam", "Al-Ikhlas"]) {
        const clips = prayerClips(name, undefined, reciter.id);
        expect(clips).toHaveLength(name === "Qiyam" ? 7 : 4);
        expect(clips.every((clip) => clip.url.includes(`/${reciter.bitrate}/${reciter.id}/`))).toBe(true);
        expect(clips.every((clip) => clip.source.includes(reciter.name))).toBe(true);
      }
      const final = prayerClips(undefined, "final-dua", reciter.id)[0];
      expect(final.url).toBe(recitationUrl(2, 201, reciter.id));
      expect(final.note).toContain("introductory words");
    }
    expect(recitationUrl(1, 1, "ar.abdurrahmaansudais")).toContain("/192/ar.abdurrahmaansudais/1.mp3");
    expect(recitationUrl(1, 1, "ar.husary")).toContain("/128/ar.husary/1.mp3");
  });
  it("rejects arbitrary reciter values and retains backward-compatible Alafasy URLs", () => {
    for (const value of [null, "", "../../file", "ar.fake", {}]) expect(isQuranReciter(value)).toBe(false);
    expect(quranReciter("ar.fake").id).toBe("ar.alafasy");
    expect(recitationUrl(2, 255)).toBe("https://cdn.islamic.network/quran/audio/128/ar.alafasy/262.mp3");
  });
  it("removes the previous local voice collection without a synthetic fallback", () => {
    expect(existsSync("public/worship/audio")).toBe(false);
    expect(existsSync("lib/worship/prayer-audio.json")).toBe(false);
    for (const guide of prayerGuides) for (const step of prayerTour(buildRakahs(guide))) {
      const unavailable = ["Niyyah & takbir", "Taslim", "qunut"].some((name) => step.id.endsWith(`-${name}`));
      if (unavailable || step.silent) expect(step.clips).toHaveLength(0);
      else expect(step.clips.length, `${guide.id}: ${step.title}`).toBeGreaterThan(0);
      for (const clip of step.clips) expect(["cdn.islamic.network", "www.hisnmuslim.com"]).toContain(new URL(clip.url).hostname);
    }
  });
  it("credits non-Quran recordings separately, including fuller wording", () => {
    for (const reciter of quranReciters) {
      expect(prayerClips("Ruku‘", undefined, reciter.id)).toEqual(prayerClips("Ruku‘"));
      expect(prayerClips("Ruku‘")[0].source).toContain("reciter not credited");
    }
    expect(prayerClips("I‘tidal").map((clip) => clip.url)).toEqual(["https://www.hisnmuslim.com/audio/ar/38.mp3", "https://www.hisnmuslim.com/audio/ar/39.mp3"]);
    expect(prayerClips("Follower praise")[0].note).toContain("hamdan kathiran");
  });
  it("keeps Quran silent for followers and preserves unique per-rakah identities", () => {
    for (const guide of prayerGuides) {
      const steps = prayerTour(buildRakahs(guide), guide.id, "ar.husary");
      expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
    }
    const steps = prayerTour(buildRakahs(findPrayerGuide("asr", "fard")!, true));
    expect(steps.filter((step) => step.silent)).toHaveLength(4);
    expect(steps.filter((step) => step.silent).every((step) => step.clips.length === 0)).toBe(true);
    expect(prayerClips("Follower praise").map((clip) => clip.url)).toEqual(["https://www.hisnmuslim.com/audio/ar/39.mp3"]);
  });
});
