import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReleaseMarkdown } from "@/app/ui/release-markdown";

describe("release notes markdown", () => {
  it("renders headings, bold text, links, lists and GFM tables", () => {
    const html = renderToStaticMarkup(React.createElement(ReleaseMarkdown, { notes: '## Title\n\n**Bold** [site](https://example.com)\n\n- item\n\n| Platform | File |\n| --- | --- |\n| Android | APK |' }));
    expect(html).toContain('<h2>Title</h2>');
    expect(html).toContain('<strong>Bold</strong>');
    expect(html).toContain('<a href="https://example.com">site</a>');
    expect(html).toContain('<li>item</li>');
    expect(html).toContain('<table>');
  });
  it("does not render raw HTML or javascript URLs", () => {
    const html = renderToStaticMarkup(React.createElement(ReleaseMarkdown, { notes: '<script>alert(1)</script> [bad](javascript:alert(1))' }));
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('href="javascript:');
  });
});
