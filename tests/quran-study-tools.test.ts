import { describe, expect, it } from "vitest";
import { juzOfVerse, khatamPortions, pageOfVerse, pageStarts, verseFromGlobal } from "@/lib/quran/divisions";
import { daysBetweenKeys, khatamStatus, parseKhatamPlan, toggleKhatamDay } from "@/lib/quran/khatam";
import { nextHifzStep } from "@/app/(site)/quran/use-recitation";
import { arabicWords } from "@/app/(site)/quran/[surah]/word-by-word";
import { tafsirFor, tafsirParagraphs, tafsirUrls } from "@/lib/quran/tafsir";
import { wrapText } from "@/lib/share/share-card";

describe("mushaf divisions and the khatam planner", () => {
  it("maps global ayah numbers to verses, pages and juz", () => {
    expect(verseFromGlobal(1)).toEqual({ surah: 1, verse: 1 });
    expect(verseFromGlobal(8)).toEqual({ surah: 2, verse: 1 });
    expect(verseFromGlobal(6236)).toEqual({ surah: 114, verse: 6 });
    expect(pageOfVerse(1)).toBe(1);
    expect(pageOfVerse(8)).toBe(2);
    expect(pageOfVerse(6236)).toBe(604);
    expect(juzOfVerse(149)).toBe(2);
    expect(pageStarts).toHaveLength(606);
  });

  it("splits the mushaf into contiguous daily portions", () => {
    const portions = khatamPortions(30);
    expect(portions).toHaveLength(30);
    expect(portions[0].start).toEqual({ surah: 1, verse: 1 });
    expect(portions.at(-1)!.end).toEqual({ surah: 114, verse: 6 });
    for (let index = 1; index < portions.length; index += 1) {
      expect(portions[index].startId).toBe(portions[index - 1].endId + 1);
      expect(portions[index].toPage - portions[index].fromPage + 1).toBeGreaterThanOrEqual(20);
    }
  });

  it("tracks progress and pace", () => {
    const plan = parseKhatamPlan(JSON.stringify({ days: 30, startDate: "2026-10-01", done: [1, 2, 2, 99], createdAt: 1 }))!;
    expect(plan.done).toEqual([1, 2]);
    const status = khatamStatus(plan, "2026-10-05");
    expect(status.scheduledDay).toBe(5);
    expect(status.behind).toBe(2);
    expect(status.ahead).toBe(0);
    expect(khatamStatus({ ...plan, done: [] }, "2026-10-01").behind).toBe(0);
    expect(khatamStatus({ ...plan, done: [1, 2, 3] }, "2026-10-01").ahead).toBe(2);
    expect(status.nextPortion?.day).toBe(3);
    expect(toggleKhatamDay(plan, 2).done).toEqual([1]);
    expect(daysBetweenKeys("2026-10-01", "2026-11-01")).toBe(31);
    expect(parseKhatamPlan("{\"days\":0}")).toBeNull();
  });
});

describe("memorisation loop", () => {
  const session = { start: 1, end: 2, verseRepeats: 2, rangeRepeats: 2, verseRound: 1, rangeRound: 1 };
  it("repeats each verse, then moves on, then repeats the passage, then finishes", () => {
    const first = nextHifzStep(session, 1);
    expect(first).toEqual({ action: "repeat", session: { ...session, verseRound: 2 } });
    const advance = nextHifzStep({ ...session, verseRound: 2 }, 1);
    expect(advance).toMatchObject({ action: "advance", verse: 2 });
    const restart = nextHifzStep({ ...session, verseRound: 2 }, 2);
    expect(restart).toMatchObject({ action: "restart", verse: 1, session: { rangeRound: 2, verseRound: 1 } });
    expect(nextHifzStep({ ...session, verseRound: 2, rangeRound: 2 }, 2)).toEqual({ action: "finish" });
  });
  it("loops forever when repeats are zero", () => {
    expect(nextHifzStep({ ...session, verseRepeats: 0, verseRound: 50 }, 1).action).toBe("repeat");
    expect(nextHifzStep({ ...session, rangeRepeats: 0, verseRound: 2, rangeRound: 9 }, 2).action).toBe("restart");
  });
});

describe("word by word and tafsir", () => {
  it("splits verses into words without the pause marks", () => {
    expect(arabicWords("بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ")).toHaveLength(4);
    expect(arabicWords("ذَٰلِكَ ٱلۡكِتَٰبُ لَا رَيۡبَۛ فِيهِۛ هُدٗى لِّلۡمُتَّقِينَ")).toHaveLength(7);
  });

  it("picks a commentary for the translation language and builds mirror URLs", () => {
    expect(tafsirFor("", "ur").slug).toBe("ur-tafseer-ibn-e-kaseer");
    expect(tafsirFor("ar-tafsir-muyassar", "en").slug).toBe("ar-tafsir-muyassar");
    expect(tafsirFor("not-a-tafsir", "en").slug).toBe("en-tafsir-al-mukhtasar");
    expect(tafsirUrls("en-tafsir-al-mukhtasar", 2, 255, ["https://example.com/tafsir"])).toEqual(["https://example.com/tafsir/en-tafsir-al-mukhtasar/2/255.json"]);
    expect(tafsirParagraphs("First line\ncontinues\n\nSecond")).toEqual(["First line continues", "Second"]);
  });
});

describe("share cards", () => {
  it("wraps text to the available width and marks truncation", () => {
    const measure = (text: string) => text.length * 10;
    expect(wrapText(measure, "one two three four five six", 100, 3)).toEqual(["one two", "three four", "five six"]);
    const clipped = wrapText(measure, "one two three four five six seven eight nine ten", 100, 2);
    expect(clipped).toHaveLength(2);
    expect(clipped[1].endsWith("…")).toBe(true);
  });
});
