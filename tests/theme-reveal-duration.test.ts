import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("theme reveal", () => {
  it("defaults to one second and retains reduced-motion and lite alternatives", () => {
    const source = readFileSync("app/ui/theme-toggle.tsx", "utf8");
    expect(source).toContain("duration = 1000");
    expect(source).toContain("prefers-reduced-motion: reduce");
    expect(source).toContain("isLitePerformance()");
    expect(source).toContain("duration: duration / 2");
  });
});
