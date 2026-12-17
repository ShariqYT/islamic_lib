import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("lyric timing layout", () => {
  it("keeps rows tall and scrollable instead of compressing a long lyric list", () => {
    const css = readFileSync("app/styles/account.css", "utf8");
    expect(css).toMatch(/\.upload-lyric-timing-list\s*\{[^}]*grid-auto-rows:\s*minmax\(52px,\s*max-content\)/);
    expect(css).toMatch(/\.upload-lyric-timing-list\s*\{[^}]*align-content:\s*start/);
    expect(css).toMatch(/\.upload-lyric-timing-list\s*\{[^}]*max-height:\s*300px/);
    expect(css).toMatch(/\.upload-lyric-line-text\s*\{[^}]*white-space:\s*normal/);
  });
  it("lets bulk audio previews use the available card width", () => {
    const css = readFileSync("app/styles/admin.css", "utf8");
    expect(css).toMatch(/\.bulk-audio-preview\s*>\s*div\s*\{\s*width:\s*100%/);
  });
});
