import type { MetadataRoute } from "next";
import { io } from "next/cache";
import { connectToDatabase } from "@/lib/db/connect";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { listPublicPlaylists } from "@/lib/library/service";
import { TrackModel } from "@/models/track";
import { CreatorProfileModel } from "@/models/creator-profile";
import { UserModel } from "@/models/user";

const siteUrl = (path: string) => `${(process.env.AUTH_URL || "http://localhost:3000").replace(/\/$/, "")}${path}`;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await io();
  await connectToDatabase();
  const [artists, albums, tracks, playlists, creators] = await Promise.all([
    ArtistModel.find({ status: "PUBLISHED" }).select("slug updatedAt").sort({ updatedAt: -1 }).limit(5_000).lean(),
    AlbumModel.aggregate([
      { $match: { status: "PUBLISHED" } },
      { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
      { $unwind: "$artist" },
      { $match: { "artist.status": "PUBLISHED" } },
      { $sort: { updatedAt: -1, _id: 1 } },
      { $limit: 5_000 },
      { $project: { slug: 1, updatedAt: 1 } },
    ]),
    TrackModel.aggregate([
      { $match: { status: "PUBLISHED" } },
      { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
      { $unwind: "$artist" },
      { $match: { "artist.status": "PUBLISHED" } },
      { $lookup: { from: AlbumModel.collection.name, localField: "album", foreignField: "_id", as: "albumDoc" } },
      { $unwind: { path: "$albumDoc", preserveNullAndEmptyArrays: true } },
      { $match: { $or: [{ album: null }, { $and: [{ "albumDoc.status": "PUBLISHED" }, { $expr: { $eq: ["$albumDoc.primaryArtist", "$primaryArtist"] } }] }] } },
      { $sort: { updatedAt: -1, _id: 1 } },
      { $limit: 30_000 },
      { $project: { slug: 1, updatedAt: 1 } },
    ]),
    listPublicPlaylists(1, 5_000).then((result) => result.items),
    CreatorProfileModel.aggregate([
      { $match: { status: "VERIFIED" } },
      { $lookup: { from: UserModel.collection.name, localField: "user", foreignField: "_id", as: "account" } },
      { $unwind: "$account" },
      { $match: { "account.status": "ACTIVE" } },
      { $sort: { updatedAt: -1, _id: 1 } },
      { $limit: 5_000 },
      { $project: { id: { $toString: "$_id" }, updatedAt: 1 } },
    ]),
  ]);
  const now = new Date();
  return [
    { url: siteUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    ...["/prayer-guide", "/dua", "/explore", "/search", "/new-releases", "/trending", "/playlists", "/creators", "/about", "/privacy", "/terms", "/copyright"].map((path) => ({ url: siteUrl(path), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...creators.map((creator: { id: string; updatedAt?: Date }) => ({ url: siteUrl(`/creators/${encodeURIComponent(creator.id)}`), lastModified: creator.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...artists.map((artist) => ({ url: siteUrl(`/artists/${encodeURIComponent(artist.slug)}`), lastModified: artist.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...albums.map((album: { slug: string; updatedAt?: Date }) => ({ url: siteUrl(`/albums/${encodeURIComponent(album.slug)}`), lastModified: album.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...tracks.map((track: { slug: string; updatedAt?: Date }) => ({ url: siteUrl(`/tracks/${encodeURIComponent(track.slug)}`), lastModified: track.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...playlists.map((playlist) => ({ url: siteUrl(`/playlists/${playlist.id}`), lastModified: playlist.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
