import { describe, expect, it } from "vitest";
import { exportSyncData } from "../apps/desktop/src/lib/sync-export";
import { desktopSyncDataSchema } from "../lib/validation/desktop-sync";
const path = "C:\\Users\\Person\\Private\\file.mp3";
const identity = "a961fb08-3a5a-44cb-a1a7-631c3c5107b0";
const state = () => ({
  trackSnapshots: { [path]: { id: path, path, title: "Title", reciter: "Reciter", album: "Album", duration: 100, palette: "red", mark: "T", artworkUrl: "data:image/jpeg;base64,secret" } },
  playlists: [{ id: "689a88f3-1277-4701-9a60-bcbd0dcf81e2", name: "Playlist", ids: [path] }], favorites: [path], recentIds: [path],
  playCounts: { [path]: 2 }, listeningSeconds: { [path]: 42 },
  downloads: { song: { slug: "song", onlineId: "507f1f77bcf86cd799439011", title: "Song", reciter: "A", album: "B", duration: 30, filename: "secret.mp3", path: "C:\\private\\secret.mp3", sizeBytes: 123, at: 2 } },
  theme: "midnight", accent: "#b8a6ff", surfaceMaterial: "soft", appearanceMode: "dark", powerMode: "balanced", volume: 80, speed: 1, shuffle: false, repeatMode: "off", uiLanguage: "en",
});
describe("portable sync export", () => {
  it("exports all areas without local paths, filenames or artwork", () => {
    const { data, identities } = exportSyncData(state(), {}, () => identity);
    expect(desktopSyncDataSchema.safeParse(data).success).toBe(true);
    expect(JSON.stringify(data)).not.toContain("secret");
    expect(JSON.stringify(data)).not.toContain("C:\\\\");
    expect(data.favorites).toEqual([`local:${identity}`]);
    expect(data.recentIds).toEqual(data.favorites);
    expect(data.insights[0]?.seconds).toBe(42);
    expect(data.downloads[0]).toEqual({ onlineId: "507f1f77bcf86cd799439011", slug: "song" });
    expect(identities[path]).toBe(identity);
  });
  it("stops rather than discarding unresolved listening data", () => {
    const input = state(); input.recentIds.push("missing");
    expect(() => exportSyncData(input, {}, () => identity)).toThrow("missing track metadata");
  });
});

it('round-trips synced local metadata without inventing a file on the other device', async () => {
  const { importSyncData } = await import('../apps/desktop/src/lib/sync-import');
  const first = exportSyncData(state(), {}, () => identity);
  const imported = importSyncData(first.data, {}, {});
  const other = { ...state(), ...imported, downloads: {} };
  const roundTrip = exportSyncData(other, imported.identities, () => { throw new Error('Unexpected ID'); });
  expect(roundTrip.data.tracks).toEqual(first.data.tracks);
  expect(roundTrip.data.playlists).toEqual(first.data.playlists);
  expect(roundTrip.data.favorites).toEqual(first.data.favorites);
  expect(roundTrip.data.insights).toEqual(first.data.insights);
  expect(Object.values(imported.trackSnapshots)[0]?.path).toBeUndefined();
});

it("exports playback effects settings for reviewed desktop sync", () => {
  const input = { ...state(), audioEffects: { reverb: 35, muffled: 20, bass: 55 }, audioEffectPreset: "custom" as const };
  const { data } = exportSyncData(input, {}, () => identity);
  expect(data.settings.audioEffects).toEqual(input.audioEffects);
  expect(data.settings.audioEffectPreset).toBe("custom");
  expect(desktopSyncDataSchema.safeParse(data).success).toBe(true);
});
