import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AudioPreview, ArtworkPreview } from "@/app/(site)/admin/catalog/bulk-upload/media-preview";

describe("bulk media previews", () => {
  it("does not create or render an audio player until preview is requested", () => {
    const file = { name: "recording.mp3", size: 1024, type: "audio/mpeg" } as File;
    const create = vi.spyOn(URL, "createObjectURL");
    const html = renderToStaticMarkup(createElement(AudioPreview, { file }));
    expect(html).toContain("Preview audio");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("<audio");
    expect(create).not.toHaveBeenCalled();
    create.mockRestore();
  });
  it("shows artwork size and guidance while the local image loads", () => {
    const file = { name: "cover.png", size: 2 * 1024 * 1024, type: "image/png" } as File;
    const html = renderToStaticMarkup(createElement(ArtworkPreview, { file }));
    expect(html).toContain("cover.png");
    expect(html).toContain("2.00 MB");
    expect(html).toContain("1200 × 1200 px (1:1)");
    expect(html).toContain("Smaller images are accepted");
  });
});
