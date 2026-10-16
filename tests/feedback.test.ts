import { describe, expect, it } from "vitest";
import { feedbackInputSchema, feedbackQuerySchema, feedbackUpdateSchema } from "@/lib/validation/feedback";
import { feedbackKindLabels, feedbackKinds, feedbackTargetHref } from "@/lib/feedback/kinds";
import { en } from "@/lib/i18n/dictionaries/en";
import { ur } from "@/lib/i18n/dictionaries/ur";
import { ar } from "@/lib/i18n/dictionaries/ar";

describe("feedback reports", () => {
  it("accepts a verse correction with an optional suggestion", () => {
    const parsed = feedbackInputSchema.parse({
      kind: "QURAN_TRANSLATION",
      target: { type: "verse", ref: "2:255", label: "Al-Baqarah 2:255" },
      message: "The translation drops the phrase about the Kursi.",
      suggestion: "",
      email: "",
    });
    expect(parsed.suggestion).toBeUndefined();
    expect(parsed.email).toBeUndefined();
    expect(parsed.target.ref).toBe("2:255");
  });

  it("rejects reports that are too short or have an invalid email", () => {
    expect(feedbackInputSchema.safeParse({ kind: "SITE", target: { type: "page", ref: "/", label: "General" }, message: "bad" }).success).toBe(false);
    expect(feedbackInputSchema.safeParse({ kind: "SITE", target: { type: "page", ref: "/", label: "General" }, message: "Something is broken here", email: "nope" }).success).toBe(false);
    expect(feedbackInputSchema.safeParse({ kind: "NOT_A_KIND", target: { type: "page", ref: "/", label: "General" }, message: "Something is broken here" }).success).toBe(false);
  });

  it("validates review updates and queue filters", () => {
    expect(feedbackUpdateSchema.safeParse({ status: "RESOLVED", adminNote: "Checked against the Madinah mushaf." }).success).toBe(true);
    expect(feedbackUpdateSchema.safeParse({ status: "DONE" }).success).toBe(false);
    expect(feedbackQuerySchema.parse({})).toEqual({ status: "OPEN", kind: undefined, page: 1, limit: 10 });
    expect(feedbackQuerySchema.parse({ status: "IN_REVIEW", kind: "TAFSIR", page: "3" })).toMatchObject({ status: "IN_REVIEW", kind: "TAFSIR", page: 3 });
  });

  it("links reviewers to the reported place", () => {
    expect(feedbackTargetHref({ type: "verse", ref: "36:12" })).toBe("/quran/36#v-12");
    expect(feedbackTargetHref({ type: "tafsir", ref: "en-tafisr-ibn-kathir:1:2" })).toBe("/quran/1#v-2");
    expect(feedbackTargetHref({ type: "track", ref: "tala-al-badru" })).toBe("/tracks/tala-al-badru");
    expect(feedbackTargetHref({ type: "page", ref: "//evil.example" })).toBe("/");
    expect(feedbackTargetHref({ type: "page", ref: "/reminders" })).toBe("/reminders");
  });

  it("labels every category in English, Urdu and Arabic", () => {
    for (const kind of feedbackKinds) {
      expect(feedbackKindLabels[kind]).toBeTruthy();
      for (const dictionary of [en, ur, ar]) expect(dictionary.feedback.kinds[kind]).toBeTruthy();
    }
  });
});
