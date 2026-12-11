import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LyricLivePreview } from "@/app/ui/lyric-live-preview";
import { LyricTimingTools } from "@/app/ui/lyric-timing-tools";

const arabic = "[00:01.00]<00:01.00>فيَّ <00:02.00>حُبٌّ\n[00:05.00]<00:05.00>واشتياقٌ <00:06.00>لا";
function preview(position: number, translationText = "") {
  return renderToStaticMarkup(createElement(LyricLivePreview, { lyricsText: arabic, translationText, manualLineTimes: [], durationSeconds: 10, currentTimeSeconds: position }));
}
describe("line-by-line upload preview", () => {
  it("shows the current Arabic line and matching translation together", () => {
    const first = preview(1.5, "First translation\nSecond translation");
    expect(first).toContain("فيَّ حُبٌّ");
    expect(first).toContain("First translation");
    expect(first).not.toContain("Second translation");
    expect(first).not.toContain("data-word-state");
    expect(preview(5.5, "First translation\nSecond translation")).toContain("Second translation");
    expect(preview(5.5)).toContain('dir="auto"');
  });
  it("handles mismatched translations and missing duration", () => {
    expect(preview(1.5, "Only one line")).toContain("Translation is not synchronized");
    expect(preview(0.5)).toContain("Play the audio to reach the first lyric line.");
    const pending = renderToStaticMarkup(createElement(LyricLivePreview, { lyricsText: arabic, manualLineTimes: [], durationSeconds: 0, currentTimeSeconds: 0 }));
    expect(pending).toContain("Waiting for audio duration");
  });
  it("uses manually captured line times", () => {
    const html = renderToStaticMarkup(createElement(LyricLivePreview, { lyricsText: "First line\nSecond line", translationText: "One\nTwo", manualLineTimes: [2000, 6000], durationSeconds: 10, currentTimeSeconds: 6.5 }));
    expect(html).toContain("Second line");
    expect(html).toContain("Two");
    expect(html).not.toContain("First line");
  });
  it("defaults to faster line timing and retains word timing as an option", () => {
    const html = renderToStaticMarkup(createElement(LyricTimingTools, { lyricsText: "First second\nThird fourth", translationText: "Uno\nDos", manualLineTimes: [1000], durationSeconds: 10, currentTimeSeconds: 1.5, onSeek: () => {}, onSetManualLineTimes: () => {}, onSetManualWordTimes: () => {}, onSetPlaybackRate: () => {} }));
    expect(html).toContain("Line by line · faster");
    expect(html).toContain("Word by word");
    expect(html).toContain("Capture line 2");
    expect(html).toContain("Uno");
    expect(html).toContain("Dos");
    expect(html).toContain("Rewind 3 seconds");
  });
  it("disables captures when locked", () => {
    const html = renderToStaticMarkup(createElement(LyricTimingTools, { lyricsText: arabic, manualLineTimes: [], durationSeconds: 10, currentTimeSeconds: 1.5, readOnly: true, onSeek: () => {}, onSetManualLineTimes: () => {} }));
    expect(html).toContain("Live lyrics preview");
    expect(html).toMatch(/class="upload-lyric-capture-button"[^>]*disabled=""/);
  });
});
