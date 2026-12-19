import { expect, it } from "vitest";
import { importSyncData } from "../apps/desktop/src/lib/sync-import";
import type { SyncDocument } from "../apps/desktop/src/lib/sync-plan";
const id = "local:a961fb08-3a5a-44cb-a1a7-631c3c5107b0";
const data: SyncDocument = { version: 1, tracks: [{ id, title: "Track", reciter: "Reciter", album: "Album", duration: 42, source: "local" }], playlists: [], favorites: [id], recentIds: [id], insights: [{ id, plays: 2, seconds: 4 }], downloads: [], settings: { theme: "midnight", accent: "#b8a6ff", surfaceMaterial: "soft", appearanceMode: "dark", powerMode: "balanced", volume: 80, speed: 1, shuffle: false, repeatMode: "off", uiLanguage: "en" } };
it("imports other-device tracks as unavailable metadata without inventing a path", () => {
  const imported = importSyncData(data, {}, {});
  const local = imported.favorites[0]!;
  expect(local).toBe(`sync:${id.slice(6)}`);
  expect(imported.trackSnapshots[local]?.path).toBeUndefined();
  expect(imported.identities[local]).toBe(id.slice(6));
  expect(imported.playCounts[local]).toBe(2);
});
it("preserves an existing local path and artwork when matching a track", () => {
  const path = "C:\\music\\file.mp3";
  const snap = { id: path, path, title: "Old", reciter: "R", album: "A", duration: 42, palette: "red", mark: "O", artworkUrl: "data:image/jpeg;base64,x" };
  const imported = importSyncData(data, { [path]: snap }, { [path]: id.slice(6) });
  expect(imported.favorites).toEqual([path]);
  expect(imported.trackSnapshots[path]?.path).toBe(path);
  expect(imported.trackSnapshots[path]?.artworkUrl).toBe(snap.artworkUrl);
});
it("rejects references with missing metadata", () => {
  expect(() => importSyncData({ ...data, favorites: ["unknown"] }, {}, {})).toThrow("missing track metadata");
});
