import type { PlayerTrack } from "@/lib/player/types";

export interface RecommendationSeed {
  artistSlug: string;
  language: string;
  plays: number;
  favorited: boolean;
}

export interface RankedRecommendation {
  track: PlayerTrack;
  reason: string;
  score: number;
}

export function rankRecommendations(input: {
  candidates: PlayerTrack[];
  trendingIds: string[];
  listenedTrackIds: string[];
  favoriteTrackIds: string[];
  followedArtistIds: string[];
  seeds: RecommendationSeed[];
  limit?: number;
}): RankedRecommendation[] {
  const listened = new Set(input.listenedTrackIds);
  const favorites = new Set(input.favoriteTrackIds);
  const followed = new Set(input.followedArtistIds);
  const trendRank = new Map(input.trendingIds.map((id, index) => [id, index]));
  const artistAffinity = new Map<string, number>();
  const languageAffinity = new Map<string, number>();

  for (const seed of input.seeds) {
    artistAffinity.set(seed.artistSlug, (artistAffinity.get(seed.artistSlug) ?? 0) + Math.min(3, seed.plays) * 1.5 + (seed.favorited ? 3 : 0));
    languageAffinity.set(seed.language, (languageAffinity.get(seed.language) ?? 0) + Math.min(2, seed.plays) + (seed.favorited ? 1 : 0));
  }

  const ranked = input.candidates.flatMap((track) => {
    if (listened.has(track.id) || favorites.has(track.id)) return [];

    const followScore = followed.has(track.primaryArtist.slug) ? 12 : 0;
    const artistScore = Math.min(8, artistAffinity.get(track.primaryArtist.slug) ?? 0);
    const languageScore = Math.min(4, languageAffinity.get(track.language) ?? 0);
    const position = trendRank.get(track.id);
    const trendScore = position === undefined ? 0 : Math.max(0, 4 - position * 0.1);
    const score = followScore + artistScore + languageScore + trendScore;
    const reason = followScore ? "From an artist you follow"
      : artistScore ? "Because you listen to this artist"
        : languageScore ? "In a language you often play"
          : trendScore ? "Popular with listeners"
            : "A fresh pick from the catalog";

    return [{ track, reason, score, trendPosition: position ?? Number.MAX_SAFE_INTEGER }];
  });

  ranked.sort((left, right) => right.score - left.score || left.trendPosition - right.trendPosition || left.track.title.localeCompare(right.track.title));

  const artistCounts = new Map<string, number>();
  const diversified: RankedRecommendation[] = [];
  for (const recommendation of ranked) {
    const artistSlug = recommendation.track.primaryArtist.slug;
    if ((artistCounts.get(artistSlug) ?? 0) >= 2) continue;
    artistCounts.set(artistSlug, (artistCounts.get(artistSlug) ?? 0) + 1);
    diversified.push(recommendation);
    if (diversified.length >= (input.limit ?? 24)) break;
  }
  return diversified;
}
