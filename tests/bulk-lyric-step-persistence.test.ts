// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveDraft, loadDraft } from "@/app/(site)/admin/catalog/bulk-upload/draft-store";
import { packFile } from "@/app/(site)/admin/catalog/bulk-upload/draft-files";

vi.mock("@/app/ui/select", () => ({ SelectField: () => null }));
vi.mock("@/app/ui/checkbox", () => ({ Checkbox: () => null }));
vi.mock("@/app/ui/disclosure", () => ({ Disclosure: ({ children }: { children: ReactNode }) => createElement("div", null, children), DisclosureTrigger: ({ children }: { children: ReactNode }) => createElement("div", null, children), DisclosureContent: ({ children }: { children: ReactNode }) => createElement("div", null, children) }));
vi.mock("@/app/ui/toast-viewport", () => ({ showToast: vi.fn() }));
import { BulkUpload } from "@/app/(site)/admin/catalog/bulk-upload/uploader";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root | undefined;
let container: HTMLElement;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function button(text: string) {
  const found = [...container.querySelectorAll("button")].find(element => element.textContent?.includes(text));
  if (!found) throw new Error(`Button not found: ${text}`);
  return found;
}
afterEach(async () => { if (root) await act(async () => root?.unmount()); root = undefined; container?.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("bulk timing across step switches", () => {
  it.each(["admin", "creator"] as const)("retains %s captures, editor position and local draft when steps and preview change", async mode => {
    const id = `timing-${mode}`;
    const file = new File(["audio"], "song.mp3", { type: "audio/mpeg" });
    const row = { id: "row-1", file: packFile(file), title: "Song", artist: "Artist", album: "", language: "English", lyrics: "First second\nThird fourth", translation: "", translationLanguage: "", transliteration: "", moods: [], credits: "", description: "", type: "NASHEED", instrumentation: "", note: "", state: "ready" };
    await saveDraft(`${mode}:${id}`, [row]);
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:audio"), revokeObjectURL: vi.fn() }));
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
    await act(async () => { root!.render(createElement(BulkUpload, { userId: id, mode })); await wait(25); });
    await act(async () => { await wait(25); });
    await act(async () => { button("Continue to audio").click(); });
    await act(async () => { button("Preview audio").click(); });
    const audio = container.querySelector("audio")!;
    expect(audio).toBeTruthy();
    Object.defineProperty(audio, "duration", { configurable: true, value: 10 });
    Object.defineProperty(audio, "currentTime", { configurable: true, writable: true, value: 1.23 });
    await act(async () => { audio.dispatchEvent(new Event("loadedmetadata", { bubbles: true })); });
    await act(async () => { button("Word by word").click(); });
    await act(async () => { button("Capture word 1").click(); });
    expect(container.textContent).toContain("1 / 4");
    expect(container.textContent).toContain("Capture word 2 of line 1");
    await act(async () => { button("The details").click(); });
    expect(container.textContent).toContain("1 word timestamps captured");
    await act(async () => { button("Audio & artwork").click(); });
    expect(container.textContent).toContain("Capture word 2 of line 1");
    await act(async () => { button("Review &").click(); });
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    await act(async () => { button("Audio & artwork").click(); });
    expect(container.querySelector("audio")).toBe(audio);
    expect(container.textContent).toContain("1 / 4");
    expect(container.textContent).toContain("Capture word 2 of line 1");
    await act(async () => { button("Close audio preview").click(); });
    expect(container.textContent).toContain("1 word timestamps retained");
    await act(async () => { button("Preview audio").click(); });
    await act(async () => { button("Word by word").click(); });
    expect(container.textContent).toContain("1 / 4");
    expect(container.textContent).toContain("Capture word 2 of line 1");
    await act(async () => { await wait(350); });
    const saved = await loadDraft<Array<typeof row & { lyricWordTimes: number[][] }>>(`${mode}:${id}`);
    expect(saved?.[0].lyricWordTimes[0][0]).toBe(1230);
    await act(async () => { root!.unmount(); });
    root = createRoot(container);
    await act(async () => { root!.render(createElement(BulkUpload, { userId: id, mode })); await wait(25); });
    await act(async () => { await wait(25); });
    expect(container.textContent).toContain("1 word timestamps captured");
    await act(async () => { button("Continue to audio").click(); });
    await act(async () => { button("Preview audio").click(); });
    await act(async () => { button("Word by word").click(); });
    // The editor starts at the next uncaptured word after the saved draft is reopened.
    expect(container.textContent).toContain("1 / 4");
    expect(container.textContent).toContain("Capture word 2 of line 1");
  });
  it.each(["admin", "creator"] as const)("retains %s line timestamps across steps and submits synchronized lines", async mode => {
    const id = `line-${mode}`;
    const file = new File(["audio"], "song.mp3", { type: "audio/mpeg" });
    const row = { id: "row-1", file: packFile(file), title: "Song", artist: "Artist", album: "", language: "English", lyrics: "First line\nSecond line", translation: "Translation one\nTranslation two", translationLanguage: "English", transliteration: "", moods: [], credits: "", description: "", type: "NASHEED", instrumentation: "", note: "", state: "ready" };
    await saveDraft(`${mode}:${id}`, [row]);
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:audio"), revokeObjectURL: vi.fn() }));
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
    await act(async () => { root!.render(createElement(BulkUpload, { userId: id, mode })); await wait(25); });
    await act(async () => { await wait(25); });
    await act(async () => { button("Continue to audio").click(); });
    await act(async () => { button("Preview audio").click(); });
    const audio = container.querySelector("audio")!;
    Object.defineProperty(audio, "duration", { configurable: true, value: 10 });
    Object.defineProperty(audio, "currentTime", { configurable: true, writable: true, value: 1.23 });
    await act(async () => { audio.dispatchEvent(new Event("loadedmetadata", { bubbles: true })); });
    await act(async () => { button("Capture line 1").click(); });
    audio.currentTime = 5.5;
    await act(async () => { button("Capture line 2").click(); });
    expect(container.textContent).toContain("2 / 2");
    await act(async () => { button("The details").click(); });
    expect(container.textContent).toContain("2 line starts captured");
    await act(async () => { button("Audio & artwork").click(); });
    expect(container.textContent).toContain("2 / 2");
    await act(async () => { await wait(350); });
    const saved = await loadDraft<Array<typeof row & { lyricLineTimes: number[] }>>(`${mode}:${id}`);
    expect(saved?.[0].lyricLineTimes).toEqual([1230, 5500]);
    const { serializeLyricsWithWordTimes } = await import("@/lib/lyrics/editor");
    const { parseSubmissionLyrics } = await import("@/lib/lyrics/parse-submission");
    const serialized = serializeLyricsWithWordTimes(row.lyrics, saved![0].lyricLineTimes, []);
    const parsed = parseSubmissionLyrics(serialized, row.translation, 10);
    expect(parsed.lines.map(line => [line.startMs, line.translation])).toEqual([[1230, "Translation one"], [5500, "Translation two"]]);
  });

});
