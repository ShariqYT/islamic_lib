import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));

describe("IslamicLib brand assets", () => {
  it("keeps browser and public SVG icons identical to the canonical 512x512 mark", () => {
    const mark = read("public/brand/islamiclib-mark.svg").toString();
    const layout = read("app/(site)/layout.tsx").toString();
    expect(read("public/icon.svg").toString()).toBe(mark);
    expect(mark).toContain('width="512" height="512" viewBox="0 0 512 512"');
    expect(layout).toContain("/brand/icon-512.png?v=arch-book-1");
    expect(layout).toContain('sizes: "512x512"');
    expect(layout).toContain("/icon.svg?v=arch-book-1");
    expect(mark).toContain("#BEEBD7");
    expect(mark).toContain("#1B234B");
  });

  it("ships correctly sized social, touch, and installable PNGs", () => {
    for (const [path, width, height] of [
      ["public/brand/islamiclib-opengraph.png", 1200, 630],
      ["app/apple-icon.png", 180, 180],
      ["public/brand/icon-192.png", 192, 192],
      ["public/brand/icon-512.png", 512, 512],
      ["public/brand/icon-maskable-512.png", 512, 512],
    ] as const) {
      const png = read(path);
      expect(png.subarray(1, 4).toString()).toBe("PNG");
      expect(png.readUInt32BE(16)).toBe(width);
      expect(png.readUInt32BE(20)).toBe(height);
    }
  });

  it("includes real multi-size favicon entries", () => {
    const ico = read("app/favicon.ico");
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(4);
    for (let i = 0; i < 4; i++) {
      const at = 6 + i * 16;
      const offset = ico.readUInt32LE(at + 12);
      const length = ico.readUInt32LE(at + 8);
      expect(offset + length).toBeLessThanOrEqual(ico.length);
      expect(ico.subarray(offset + 1, offset + 4).toString()).toBe("PNG");
    }
  });

  it("supports both light and dark wordmarks", () => {
    expect(read("public/brand/islamiclib-wordmark.svg").toString()).toContain("#1B234B");
    expect(read("public/brand/islamiclib-wordmark-dark.svg").toString()).toContain("#F5F3E9");
  });
});


it("keeps native apps and website on the same mark", () => {
  const mark = read("public/brand/islamiclib-mark.svg").toString();
  expect(read("apps/desktop/public/brand/islamiclib-mark.svg").toString()).toBe(mark);
  expect(read("apps/mobile/public/brand/islamiclib-mark.svg").toString()).toBe(mark);
  expect(read("apps/mobile/package.json").toString()).toContain("assets/brand/icons.json");
});

it("uses the self-hosted wordmark font in both website brand placements", () => {
  const style = read("app/styles/brand.css").toString();
  const layout = read("app/(site)/layout.tsx").toString();
  expect(style).toContain('"Playfair Display Variable"');
  expect(layout).toContain('@fontsource-variable/playfair-display/wght.css');
  expect(read("app/ui/site-header.tsx").toString()).toContain("BrandLogo");
  expect(read("app/ui/site-footer.tsx").toString()).toContain("BrandLogo");
});
