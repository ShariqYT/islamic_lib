import { describe, expect, it } from "vitest";
import { catalogSearchSchema, escapeRegex } from "@/lib/validation/catalog";

describe("catalogSearchSchema", () => {
  it("normalizes empty search and supplies safe paging defaults", () => {
    expect(catalogSearchSchema.parse({ q: "   ", lyrics: "   " })).toEqual({
      q: undefined,
      lyrics: undefined,
      sort: "recent",
      page: 1,
      limit: 24,
    });
  });

  it("accepts blank optional controls submitted by the search form", () => {
    expect(catalogSearchSchema.parse({ q: "nasheed", lyrics: "", artist: "", album: "", language: "", releaseFrom: "", releaseTo: "", sort: "recent", limit: "24" })).toEqual({
      q: "nasheed",
      lyrics: undefined,
      artist: undefined,
      album: undefined,
      language: undefined,
      releaseFrom: undefined,
      releaseTo: undefined,
      sort: "recent",
      page: 1,
      limit: 24,
    });
  });

  it("accepts the naat type filter and treats an empty type control as unset", () => {
    expect(catalogSearchSchema.parse({ recordingType: "NAAT" }).recordingType).toBe("NAAT");
    expect(catalogSearchSchema.parse({ recordingType: "" }).recordingType).toBeUndefined();
    expect(catalogSearchSchema.safeParse({ recordingType: "INVALID" }).success).toBe(false);
  });

  it("accepts bounded search filters", () => {
    expect(catalogSearchSchema.parse({
      q: "  Ya Nabi  ",
      lyrics: "  mercy and peace ",
      artist: "  Maher Zain  ",
      album: "One  ",
      language: "Arabic",
      releaseFrom: "2024-01-01",
      releaseTo: "2024-12-31",
      sort: "title",
      page: "3",
      limit: "12",
    })).toEqual({
      q: "Ya Nabi",
      lyrics: "mercy and peace",
      artist: "Maher Zain",
      album: "One",
      language: "Arabic",
      releaseFrom: "2024-01-01",
      releaseTo: "2024-12-31",
      sort: "title",
      page: 3,
      limit: 12,
    });
  });

  it("rejects unsupported languages and excessive page sizes", () => {
    expect(catalogSearchSchema.safeParse({ language: "Unknown" }).success).toBe(false);
    expect(catalogSearchSchema.safeParse({ limit: "1000" }).success).toBe(false);
    expect(catalogSearchSchema.safeParse({ page: "0" }).success).toBe(false);
    expect(catalogSearchSchema.safeParse({ releaseFrom: "2025-01-01", releaseTo: "2024-12-31" }).success).toBe(false);
    expect(catalogSearchSchema.safeParse({ lyrics: "a".repeat(121) }).success).toBe(false);
  });
});

describe("escapeRegex", () => {
  it("escapes regex syntax before user text becomes a MongoDB regex filter", () => {
    expect(escapeRegex("nasheed.*(live)+")).toBe("nasheed\\.\\*\\(live\\)\\+");
  });
});
