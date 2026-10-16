import { describe, expect, it } from "vitest";
import { pageWindow, parsePageParam } from "@/lib/ui/page-window";

describe("page query parsing", () => {
  it("accepts positive whole numbers and falls back to page 1 otherwise", () => {
    expect(parsePageParam("3")).toBe(3);
    expect(parsePageParam([" 7 ", "2"])).toBe(7);
    expect(parsePageParam(undefined)).toBe(1);
    expect(parsePageParam("0")).toBe(1);
    expect(parsePageParam("-2")).toBe(1);
    expect(parsePageParam("2.5")).toBe(1);
    expect(parsePageParam("abc")).toBe(1);
    expect(parsePageParam("1e3")).toBe(1);
  });

  it("caps the page at the allowed maximum", () => {
    expect(parsePageParam("999999", 5)).toBe(5);
    expect(parsePageParam("12345678")).toBe(1);
  });

  it("keeps the first, last and neighbouring pages in the window", () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
    expect(pageWindow(2, 20)).toEqual([1, 2, 3, "gap", 20]);
  });
});
