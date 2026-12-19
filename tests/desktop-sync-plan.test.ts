import { describe, expect, it } from "vitest";
import { planSync, type SyncDocument } from "../apps/desktop/src/lib/sync-plan";
const empty = (): SyncDocument => ({ version: 1, tracks: [], playlists: [], favorites: [], recentIds: [], insights: [], downloads: [], settings: { theme: "midnight", accent: "#b8a6ff", surfaceMaterial: "soft", appearanceMode: "dark", powerMode: "balanced", volume: 80, speed: 1, shuffle: false, repeatMode: "off", uiLanguage: "en" } });
const track = (id: string) => ({ id, title: id, reciter: "Artist", album: "Album", duration: 100, source: "local" as const });
describe("desktop sync planning", () => {
  it("merges independent changes without overwriting", () => {
    const base = empty(), local = empty(), remote = empty();
    local.tracks.push(track("a")); local.favorites.push("a");
    remote.tracks.push(track("b")); remote.favorites.push("b");
    remote.settings.volume = 50;
    const result = planSync(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.data?.favorites).toEqual(["a", "b"]);
    expect(result.data?.settings.volume).toBe(50);
  });
  it("requires a decision for conflicting settings and recents", () => {
    const base = empty(), local = empty(), remote = empty();
    local.settings.volume = 30; remote.settings.volume = 40;
    local.recentIds = ["a"]; remote.recentIds = ["b"];
    const result = planSync(base, local, remote);
    expect(result.data).toBeNull();
    expect(result.conflicts.map((item) => item.area)).toEqual(["Settings", "Recently played"]);
  });
  it("propagates an uncontested removal from an existing base", () => {
    const base = empty(), local = empty(), remote = empty();
    base.tracks.push(track("a")); local.tracks.push(track("a")); remote.tracks.push(track("a"));
    base.favorites.push("a"); remote.favorites.push("a");
    expect(planSync(base, local, remote).data?.favorites).toEqual([]);
  });
  it("stops if a merged reference lacks track metadata", () => {
    const base = empty(), local = empty(), remote = empty();
    local.favorites.push("a");
    const result = planSync(base, local, remote);
    expect(result.data).toBeNull();
    expect(result.conflicts[0]?.area).toBe("Missing track metadata");
  });
  it("does not treat a newly connected device as a deletion of remote data", () => {
    const local = empty(), remote = empty();
    remote.tracks.push(track("a")); remote.favorites.push("a");
    expect(planSync(null, local, remote).data?.favorites).toEqual(["a"]);
  });
});

describe("conflict decisions", () => {
  it("only applies a value after an explicit choice", () => {
    const base = empty(), local = empty(), remote = empty();
    local.settings.volume = 30; remote.settings.volume = 40;
    const pending = planSync(base, local, remote);
    expect(pending.data).toBeNull();
    const resolved = planSync(base, local, remote, { [JSON.stringify(["Settings", "volume"])]: "remote" });
    expect(resolved.conflicts).toEqual([]);
    expect(resolved.data?.settings.volume).toBe(40);
  });
});
