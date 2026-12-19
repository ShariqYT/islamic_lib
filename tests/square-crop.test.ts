import { describe, expect, it } from "vitest";
import { squareCrop } from "@/lib/images/square-crop";
describe("square crop", () => {
  it("centers a wide image and handles positioning", () => {
    expect(squareCrop(800, 400, 1, 50, 50)).toEqual({ x: 200, y: 0, side: 400 });
    expect(squareCrop(800, 400, 1, 100, 0)).toEqual({ x: 400, y: 0, side: 400 });
  });
  it("keeps the crop within the image when zoomed", () => {
    expect(squareCrop(400, 800, 2, 100, 100)).toEqual({ x: 200, y: 600, side: 200 });
    expect(squareCrop(400, 800, 2, -2, 150)).toEqual({ x: 0, y: 600, side: 200 });
  });
  it("rejects invalid dimensions", () => expect(() => squareCrop(0, 800, 1, 50, 50)).toThrow());
});
