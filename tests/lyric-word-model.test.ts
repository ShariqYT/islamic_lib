import { Types } from "mongoose";
import { describe, expect, it } from "vitest";
import { SubmissionModel } from "@/models/submission";
import { LyricModel } from "@/models/lyric";
import { serializeLyricsWithWordTimes } from "@/lib/lyrics/editor";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";

describe("timestamped lyrics database schemas", () => {
  it("validates submission text and published word arrays without stripping them", async () => {
    const lyrics = serializeLyricsWithWordTimes("First second", [], [[1230, 2700]]);
    const submission = new SubmissionModel({ uploader: new Types.ObjectId(), title: "Song", artistName: "Artist", language: "English", lyrics, rightsDeclaration: true, status: "UPLOADING" });
    await expect(submission.validate()).resolves.toBeUndefined();
    expect(submission.toObject().lyrics).toBe(lyrics);
    const parsed = parseSubmissionLyrics(lyrics, undefined, 10);
    const published = new LyricModel({ track: new Types.ObjectId(), submittedBy: new Types.ObjectId(), language: "English", status: "PUBLISHED", lines: parsed.lines });
    await expect(published.validate()).resolves.toBeUndefined();
    expect(published.toObject().lines[0].wordStartMs).toEqual([1230, 2700]);
  });
});
