import { describe, expect, it } from "vitest";
import { desktopSyncWriteSchema } from "@/lib/validation/desktop-sync";
const localId = "local:a961fb08-3a5a-44cb-a1a7-631c3c5107b0";
const valid = () => ({
  expectedUserId: "507f1f77bcf86cd799439011", expectedRevision: 0,
  data: {
    version: 1,
    tracks: [{ id: localId, title: "Nasheed", reciter: "Reciter", album: "Album", duration: 200, source: "local" }],
    playlists: [{ id: "689a88f3-1277-4701-9a60-bcbd0dcf81e2", name: "Playlist", ids: [localId] }],
    favorites: [localId], recentIds: [localId], insights: [{ id: localId, plays: 3, seconds: 500 }], downloads: [],
    settings: { theme: "midnight", accent: "#b8a6ff", surfaceMaterial: "soft", appearanceMode: "dark", powerMode: "balanced", volume: 80, speed: 1, shuffle: false, repeatMode: "off", uiLanguage: "en" },
  },
});
describe("desktop sync validation", () => {
  it("accepts portable metadata for the requested areas", () => expect(desktopSyncWriteSchema.safeParse(valid()).success).toBe(true));
  it("accepts the disabled visualizer in a desktop backup", () => {
    const input = valid();
    Object.assign(input.data.settings, { viz: "None" });
    expect(desktopSyncWriteSchema.safeParse(input).success).toBe(true);
  });
  it("rejects local paths and artwork fields", () => {
    const input = valid();
    Object.assign(input.data.tracks[0]!, { path: "C:\\private\\file.mp3", artworkUrl: "data:image/png;base64,AAAA" });
    expect(desktopSyncWriteSchema.safeParse(input).success).toBe(false);
  });
  it("rejects missing metadata references", () => {
    const input = valid(); input.data.favorites = ["online:507f1f77bcf86cd799439011"];
    expect(desktopSyncWriteSchema.safeParse(input).success).toBe(false);
  });
  it("rejects local IDs that are paths and mismatched catalog IDs", () => {
    const input = valid(); input.data.tracks[0]!.id = "C:\\music\\a.mp3";
    expect(desktopSyncWriteSchema.safeParse(input).success).toBe(false);
    const other = valid(); Object.assign(other.data.tracks[0]!, { source: "online", onlineId: "507f1f77bcf86cd799439011" });
    expect(desktopSyncWriteSchema.safeParse(other).success).toBe(false);
  });
  it("rejects duplicated identities and negative revisions", () => {
    const input = valid(); input.data.tracks.push({ ...input.data.tracks[0]! });
    expect(desktopSyncWriteSchema.safeParse(input).success).toBe(false);
    const other = valid(); other.expectedRevision = -1;
    expect(desktopSyncWriteSchema.safeParse(other).success).toBe(false);
  });
});

it("validates optional effect settings and rejects malformed levels", () => {
  const input = valid();
  Object.assign(input.data.settings, { audioEffects: { reverb: 35, muffled: 0, bass: 40 }, audioEffectPreset: "custom" });
  expect(desktopSyncWriteSchema.safeParse(input).success).toBe(true);
  Object.assign(input.data.settings, { audioEffects: { reverb: 101, muffled: 0, bass: 40 } });
  expect(desktopSyncWriteSchema.safeParse(input).success).toBe(false);
});
