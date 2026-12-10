import { describe, expect, it } from "vitest";
import { validateRecording } from "@/app/(site)/admin/catalog/bulk-upload/validation";

const row = { id: "1", title: "Delete Test A", artist: "Test A", language: "", translation: "", translationLanguage: "", file: { name: "test.mp3", size: 400_000 } };

describe("bulk recording validation", () => {
  it("identifies a missing recording language instead of listing unrelated requirements", () => {
    expect(validateRecording(row, "", [row])).toEqual(["Choose a recording language for this item or select a default recording language above."]);
    expect(validateRecording(row, "English", [row])).toEqual([]);
    expect(validateRecording({ ...row, language: "Urdu" }, "", [row])).toEqual([]);
  });
  it("reports each actual issue, including hidden translation details", () => {
    const invalid = { ...row, title: "", artist: " ", translation: "Words", file: { name: "bad.txt", size: 10 } };
    expect(validateRecording(invalid, "English", [invalid])).toEqual([
      "Enter a title.", "Enter an artist.", "Choose a translation language under optional details.",
      "Choose a supported audio format (AAC, FLAC, M4A, MP4, MP3, OGG, OGA, OPUS, WAV or WEBM).",
      "Audio must be between 8 KB and 100 MB.",
    ]);
  });
  it("checks optional artwork before starting an upload", () => {
    const withArt = { ...row, artwork: { name: "cover.png", type: "image/png", size: 1024 } };
    expect(validateRecording(withArt, "English", [withArt])).toEqual([]);
    for (const artwork of [{ ...withArt.artwork, size: 0 }, { ...withArt.artwork, size: 6 * 1024 * 1024 }, { ...withArt.artwork, name: "cover.jpg" }, { ...withArt.artwork, type: "image/gif" }]) {
      expect(validateRecording({ ...withArt, artwork }, "English", [withArt])).toContain("Artwork must be a JPEG, PNG or WebP image with a matching filename, between 8 bytes and 5 MB.");
    }
  });
  it("checks the serialized length after timing markers are added", () => {
    const timed = { ...row, lyrics: "x".repeat(19_998), lyricLineTimes: [1_000] };
    expect(validateRecording(timed, "English", [timed])).toContain("Lyrics including captured timestamps must be at most 20,000 characters. Shorten the lyrics or use estimated timing.");
  });
  it("only flags duplicates when both title and artist are present", () => {
    expect(validateRecording(row, "English", [row, { ...row, id: "2", title: " delete test a " }])).toEqual(["Another recording in this batch has the same title and artist."]);
    const empty = { ...row, title: "", artist: "" };
    expect(validateRecording(empty, "English", [empty, { ...empty, id: "2" }])).toEqual(["Enter a title.", "Enter an artist."]);
  });
});
