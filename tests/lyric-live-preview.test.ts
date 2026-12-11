import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LyricLivePreview } from "@/app/ui/lyric-live-preview";
import { LyricTimingTools } from "@/app/ui/lyric-timing-tools";

const timedArabic = "[00:01.00]<00:01.00>فيَّ <00:02.00>حُبٌّ\n[00:05.00]<00:05.00>واشتياقٌ <00:06.00>لا";
function preview(position: number, lyricsText = timedArabic) {
  return renderToStaticMarkup(createElement(LyricLivePreview, { lyricsText, manualLineTimes: [], durationSeconds: 10, currentTimeSeconds: position }));
}

describe("live upload lyric preview", () => {
  it("highlights Arabic words at their explicit cues and switches lines", () => {
    expect(preview(1.5)).toMatch(/data-word-state="active">فيَّ/);
    expect(preview(1.5)).toMatch(/data-word-state="upcoming">حُبٌّ/);
    expect(preview(2.5)).toMatch(/data-word-state="spoken">فيَّ/);
    expect(preview(2.5)).toMatch(/data-word-state="active">حُبٌّ/);
    expect(preview(5.5)).toMatch(/data-word-state="active">واشتياقٌ/);
    expect(preview(5.5)).toContain('dir="auto"');
  });
  it("does not highlight before the first line or when duration is unavailable", () => {
    expect(preview(0.5)).toContain("Play the audio to reach the first lyric line.");
    const pending = renderToStaticMarkup(createElement(LyricLivePreview, { lyricsText: timedArabic, manualLineTimes: [], durationSeconds: 0, currentTimeSeconds: 0 }));
    expect(pending).toContain("Waiting for audio duration");
    expect(pending).not.toContain('data-word-state="active"');
  });
  it("uses captured line times and estimates words for untimed lyrics", () => {
    const html = renderToStaticMarkup(createElement(LyricLivePreview, { lyricsText: "First line\nSecond line", manualLineTimes: [2000, 6000], durationSeconds: 10, currentTimeSeconds: 4.5 }));
    expect(html).toMatch(/data-word-state="spoken">First/);
    expect(html).toMatch(/data-word-state="active">line/);
    expect(html).toContain("Word timing is estimated");
  });
  it("previews a fully captured line at the captured word times", () => {
    const html = renderToStaticMarkup(createElement(LyricLivePreview, { lyricsText: "First second\nThird fourth", manualLineTimes: [], manualWordTimes: [[1000, 8000]], durationSeconds: 20, currentTimeSeconds: 8.5 }));
    expect(html).toMatch(/data-word-state="active">second/);
  });
  it("shows progress and playback helpers for timing words", () => {
    const html = renderToStaticMarkup(createElement(LyricTimingTools, { lyricsText: "First second", manualLineTimes: [], manualWordTimes: [[1000]], durationSeconds: 10, currentTimeSeconds: 1.5, onSeek: () => {}, onSetManualLineTimes: () => {}, onSetManualWordTimes: () => {}, onSetPlaybackRate: () => {} }));
    expect(html).toContain("1 / 2");
    expect(html).toContain("Rewind 3 seconds");
    expect(html).toContain("Undo last capture");
    expect(html).toContain("0.75×");
    expect(html).toContain("Playback speed does not change the saved timestamps");
  });
  it("includes the same preview inside the shared timing tools and respects locked edits", () => {
    const html = renderToStaticMarkup(createElement(LyricTimingTools, { lyricsText: timedArabic, manualLineTimes: [1000], manualWordTimes: [[1000, 2000], [5000, 6000]], durationSeconds: 10, currentTimeSeconds: 1.5, readOnly: true, onSeek: () => {}, onSetManualLineTimes: () => {} }));
    expect(html).toContain("Live lyrics preview");
    expect(html).toMatch(/class="upload-lyric-clear-word"[^>]*disabled=""/);
    expect(html).toMatch(/disabled=""[^>]*title="Capture this word/);
    expect(html).toMatch(/data-word-state="active">فيَّ/);
    expect(html).toContain('class="upload-word-list" dir="auto"');
    expect(html).toMatch(/aria-label="Lyric lines and timing"[^>]*tabindex="0"/i);
  });
});
