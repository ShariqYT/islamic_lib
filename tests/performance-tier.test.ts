import { describe, expect, it } from "vitest";
import { detectPerformanceTier, performanceTierScript, resolvePerformanceTier } from "@/lib/perf/tier";

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

describe("performance tiers", () => {
  it("uses battery saver on iPhones, iPads and low-memory or low-core devices", () => {
    expect(detectPerformanceTier({ userAgent: iphone })).toBe("lite");
    expect(detectPerformanceTier({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 5 })).toBe("lite");
    expect(detectPerformanceTier({ userAgent: "Android", deviceMemory: 2, hardwareConcurrency: 8 })).toBe("lite");
    expect(detectPerformanceTier({ userAgent: "Android", deviceMemory: 4, hardwareConcurrency: 8 })).toBe("lite");
    expect(detectPerformanceTier({ userAgent: "Android", deviceMemory: 8, hardwareConcurrency: 4 })).toBe("lite");
    expect(detectPerformanceTier({ userAgent: "Android", deviceMemory: 8, hardwareConcurrency: 8, connection: { saveData: true } })).toBe("lite");
    expect(detectPerformanceTier({ userAgent: "Android", deviceMemory: 8, hardwareConcurrency: 8, connection: { effectiveType: "slow-2g" } })).toBe("lite");
  });

  it("keeps full effects on capable devices, including desktop Macs", () => {
    expect(detectPerformanceTier({ userAgent: "Android", deviceMemory: 8, hardwareConcurrency: 8, connection: { effectiveType: "4g" } })).toBe("full");
    expect(detectPerformanceTier({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 0, hardwareConcurrency: 8 })).toBe("full");
    expect(detectPerformanceTier({ userAgent: "Firefox", hardwareConcurrency: 12 })).toBe("full");
  });

  it("honours an explicit choice from Settings", () => {
    expect(resolvePerformanceTier("full", { userAgent: iphone })).toBe("full");
    expect(resolvePerformanceTier("lite", { userAgent: "Android", deviceMemory: 8, hardwareConcurrency: 8 })).toBe("lite");
    expect(resolvePerformanceTier(null, { userAgent: iphone })).toBe("lite");
  });

  it("ships a self-contained head script that sets the tier before first paint", () => {
    const attributes: Record<string, string> = {};
    const run = new Function("document", "localStorage", "navigator", "matchMedia", "location", performanceTierScript);
    run(
      { documentElement: { dataset: attributes } },
      { getItem: () => null },
      { userAgent: iphone, platform: "iPhone", maxTouchPoints: 5 },
      () => ({ matches: false }),
      { pathname: "/quran" },
    );
    expect(attributes).toEqual({ perf: "lite", motion: "lite" });
  });
});
