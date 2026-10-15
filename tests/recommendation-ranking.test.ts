import { describe, expect, it } from "vitest";
import { rankRecommendations } from "@/lib/recommendations/ranking";
import type { PlayerTrack } from "@/lib/player/types";

const track = (id: string, artistSlug = "artist-a", language = "Arabic"): PlayerTrack => ({
  id,
  slug: `track-${id}`,
  title: `Track ${id}`,
  primaryArtist: { name: artistSlug, slug: artistSlug },
  language,
  durationSeconds: 180,
});

describe("recommendation ranking", () => {
  it("explains artist and language affinity while excluding played and saved tracks", () => {
    const ranked = rankRecommendations({
      candidates: [track("played", "artist-a"), track("saved", "artist-a"), track("artist-pick", "artist-a"), track("language-pick", "artist-b"), track("other", "artist-c", "Urdu")],
      trendingIds: [],
      listenedTrackIds: ["played"],
      favoriteTrackIds: ["saved"],
      followedArtistIds: [],
      seeds: [{ artistSlug: "artist-a", language: "Arabic", plays: 2, favorited: true }],
    });

    expect(ranked.map(({ track: result }) => result.id)).toEqual(["artist-pick", "language-pick", "other"]);
    expect(ranked[0]?.reason).toBe("Because you listen to this artist");
    expect(ranked[1]?.reason).toBe("In a language you often play");
  });

  it("prioritizes followed artists, keeps trend picks, and limits each artist to two tracks", () => {
    const ranked = rankRecommendations({
      candidates: [track("a1", "artist-a"), track("a2", "artist-a"), track("a3", "artist-a"), track("b1", "artist-b")],
      trendingIds: ["b1", "a1", "a2", "a3"],
      listenedTrackIds: [],
      favoriteTrackIds: [],
      followedArtistIds: ["artist-a"],
      seeds: [],
      limit: 4,
    });

    expect(ranked.slice(0, 2).map(({ track: result }) => result.id)).toEqual(["a1", "a2"]);
    expect(ranked[0]?.reason).toBe("From an artist you follow");
    expect(ranked.map(({ track: result }) => result.id)).not.toContain("a3");
    expect(ranked.at(-1)?.reason).toBe("Popular with listeners");
  });
});
