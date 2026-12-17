import { describe, expect, it } from "vitest";
import { unfinishedRows } from "@/app/(site)/admin/catalog/bulk-upload/batch-policy";

describe("bulk batch cleanup", () => {
  it("clears only confirmed publications and keeps every unfinished upload, even interrupted ones", () => {
    const rows = ["published", "failed", "working", "ready"].map((state, id) => ({ id, state }));
    expect(unfinishedRows(rows)).toEqual(rows.slice(1));
    expect(rows).toHaveLength(4);
  });
});
