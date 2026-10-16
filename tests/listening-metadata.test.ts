import { describe, expect, it } from "vitest";
import { instrumentationFromParam, isInstrumentation, moodFromSlug, normalizeMoods, stationMoods } from "@/lib/catalog/sound";
import { catalogSearchSchema } from "@/lib/validation/catalog";
import { submissionRefineSchema } from "@/lib/validation/submission-review";
import { adminTrackUpdateSchema } from "@/lib/validation/admin-catalog";

describe("sound and mood metadata", () => {
  it("maps short URL values to stored performance styles", () => {
    expect(instrumentationFromParam("vocals")).toBe("VOCALS_ONLY");
    expect(instrumentationFromParam("DAFF")).toBe("DAFF");
    expect(instrumentationFromParam("guitar")).toBeUndefined();
    expect(isInstrumentation("INSTRUMENTS")).toBe(true);
    expect(isInstrumentation("")).toBe(false);
  });

  it("keeps known moods once, in a stable order, at most four", () => {
    expect(normalizeMoods(["SLEEP", "CALM", "SLEEP", "PARTY"])).toEqual(["CALM", "SLEEP"]);
    expect(normalizeMoods(["EID", "KIDS", "FOCUS", "SLEEP", "CALM"])).toEqual(["CALM", "SLEEP", "FOCUS", "KIDS"]);
    expect(normalizeMoods("CALM")).toEqual([]);
  });

  it("resolves station slugs and lists the four mood stations", () => {
    expect(moodFromSlug("calm")).toBe("CALM");
    expect(moodFromSlug("Ramadan")).toBe("RAMADAN");
    expect(moodFromSlug("unknown")).toBeUndefined();
    expect(stationMoods).toEqual(["CALM", "SLEEP", "FOCUS", "KIDS"]);
  });

  it("filters the catalog by sound and mood", () => {
    const parsed = catalogSearchSchema.parse({ instrumentation: "VOCALS_ONLY", mood: "SLEEP" });
    expect(parsed.instrumentation).toBe("VOCALS_ONLY");
    expect(parsed.mood).toBe("SLEEP");
    expect(catalogSearchSchema.parse({ instrumentation: "", mood: "" })).toMatchObject({ instrumentation: undefined, mood: undefined });
    expect(catalogSearchSchema.safeParse({ mood: "PARTY" }).success).toBe(false);
  });

  it("lets reviewers set or clear the performance style and moods", () => {
    expect(submissionRefineSchema.parse({ instrumentation: "", moods: [] })).toEqual({ instrumentation: "", moods: [] });
    expect(submissionRefineSchema.safeParse({ moods: ["CALM", "SLEEP", "FOCUS", "KIDS", "EID"] }).success).toBe(false);
    expect(adminTrackUpdateSchema.parse({ instrumentation: null, moods: ["EID"] })).toEqual({ instrumentation: null, moods: ["EID"] });
  });
});
