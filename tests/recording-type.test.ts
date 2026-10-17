import { describe, expect, it } from "vitest";
import { recordingTypeFromParam, recordingTypeValues } from "@/lib/catalog/recording-type";

describe("recording type catalog labels", () => {
  it("exposes nasheed and naat as first-class recording types", () => {
    expect(recordingTypeValues).toEqual(["NASHEED", "NAAT"]);
  });

  it("accepts friendly and canonical type query values", () => {
    expect(recordingTypeFromParam("naat")).toBe("NAAT");
    expect(recordingTypeFromParam("NASHEED")).toBe("NASHEED");
    expect(recordingTypeFromParam("unknown")).toBeUndefined();
    expect(recordingTypeFromParam(undefined)).toBeUndefined();
  });
});
