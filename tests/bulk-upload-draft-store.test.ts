import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { packFile, unpackFile, type SavedFile } from "@/app/[lang]/admin/catalog/bulk-upload/draft-files";
import { loadDraft, saveDraft } from "@/app/[lang]/admin/catalog/bulk-upload/draft-store";

describe("bulk upload local recovery", () => {
  it("restores saved rows and audio bytes, scoped to the admin", async () => {
    const rows = [{ submissionId: "507f1f77bcf86cd799439011", file: new Blob(["audio data"], { type: "audio/mpeg" }), state: "working" }];
    await saveDraft("admin:one", rows);
    const saved = await loadDraft<typeof rows>("admin:one");
    expect(saved?.[0].submissionId).toBe(rows[0].submissionId);
    expect(await saved?.[0].file.text()).toBe("audio data");
    expect(await loadDraft("admin:two")).toBeUndefined();
  });
  it("retains file names even when IndexedDB restores files as blobs", async () => {
    const file = new File(["audio data"], "recording.mp3", { type: "audio/mpeg", lastModified: 123 });
    await saveDraft("admin:file", packFile(file));
    const restored = unpackFile((await loadDraft<SavedFile>("admin:file"))!);
    expect(restored.name).toBe("recording.mp3");
    expect(restored.type).toBe("audio/mpeg");
    expect(restored.lastModified).toBe(123);
    expect(await restored.text()).toBe("audio data");
  });
  it("replaces the saved snapshot including removals", async () => {
    await saveDraft("admin:remove", [{ id: "one" }]);
    await saveDraft("admin:remove", []);
    expect(await loadDraft("admin:remove")).toEqual([]);
  });
});
