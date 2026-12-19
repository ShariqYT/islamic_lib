import { describe, expect, it } from "vitest";
import { buildPortableLibrary, compareSyncItems, mergeSyncCollection } from "../apps/desktop/src/lib/portable-sync";
import type { TrackSnapshot } from "../apps/desktop/src/types";

const localPath = "C:\\Users\\Someone\\Private\\Nasheed.mp3";
const snapshot: TrackSnapshot = { id: localPath, path: localPath, title: "Nasheed", reciter: "Reciter", album: "Album", duration: 123, palette: "red", mark: "N", artworkUrl: "data:image/png;base64,c2VjcmV0" };
const makeId = () => "a961fb08-3a5a-44cb-a1a7-631c3c5107b0";

describe("portable desktop library preparation", () => {
  it("keeps paths and embedded artwork out of transmitted metadata and references", () => {
    const result = buildPortableLibrary({ tracks: { [localPath]: snapshot }, playlists: [{ id: "playlist-1", name: "Favorites", ids: [localPath] }], favorites: [localPath], identities: {}, makeId });
    const { identities, unresolved, ...upload } = result;
    expect(unresolved).toEqual([]);
    expect(JSON.stringify(upload)).not.toContain(localPath);
    expect(JSON.stringify(upload)).not.toContain("base64");
    expect(upload.playlists[0].ids).toEqual([`local:${makeId()}`]);
    expect(upload.favorites).toEqual([`local:${makeId()}`]);
    expect(identities[localPath]).toBe(makeId());
  });
  it("reuses a local identity and never generates device paths for catalog items", () => {
    const online = { ...snapshot, id: "online-item", source: "online" as const, onlineId: "507f1f77bcf86cd799439011", slug: "a" };
    const result = buildPortableLibrary({ tracks: { [localPath]: snapshot, online: online }, playlists: [], favorites: [localPath, "online"], identities: { [localPath]: makeId() }, makeId: () => { throw new Error("unexpected identity creation"); } });
    expect(result.favorites).toEqual([`local:${makeId()}`, "online:507f1f77bcf86cd799439011"]);
  });
  it("surfaces unknown references for review instead of silently dropping them", () => {
    const result = buildPortableLibrary({ tracks: {}, playlists: [{ id: "p", name: "P", ids: [localPath] }], favorites: [localPath], identities: {}, makeId });
    expect(result.unresolved).toEqual([localPath]);
  });
  it("refuses duplicate identities", () => {
    expect(() => buildPortableLibrary({ tracks: { one: snapshot, two: snapshot }, playlists: [], favorites: [], identities: {}, makeId })).toThrow("share a portable identity");
  });
  it("reports conflicting values rather than replacing either side", () => {
    const result = compareSyncItems({ theme: "dark", local: "a" }, { theme: "light", cloud: "b" }, (a, b) => a === b);
    expect(result.merged).toEqual({ theme: "dark", local: "a", cloud: "b" });
    expect(result.conflicts).toEqual([{ id: "theme", local: "dark", remote: "light" }]);
  });
});

describe("three-way sync merge", () => {
  const equal = (a: string, b: string) => a === b;
  it("merges independent additions and propagates a one-sided deletion", () => {
    const result = mergeSyncCollection({ removed: "old", same: "x" }, { same: "x", local: "a" }, { removed: "old", same: "x", remote: "b" }, equal);
    expect({ ...result.merged }).toEqual({ same: "x", local: "a", remote: "b" });
    expect(result.conflicts).toEqual([]);
  });
  it("does not silently overwrite concurrent edits or delete versus edit", () => {
    const result = mergeSyncCollection({ name: "old", removed: "old" }, { name: "local" }, { name: "remote", removed: "edited" }, equal);
    expect(result.conflicts.map((item) => item.id)).toEqual(["name", "removed"]);
    expect(Object.keys(result.merged)).toHaveLength(0);
  });
});
