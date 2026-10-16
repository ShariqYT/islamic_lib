import { z } from "zod";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { connectToDatabase } from "@/lib/db/connect";
import { AlbumModel, type AlbumRecord } from "@/models/album";
import { ArtistModel, type ArtistRecord } from "@/models/artist";
import { TrackModel, type TrackRecord } from "@/models/track";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { createAdminCatalogEntity } from "@/lib/catalog/admin-service";
import { adminAlbumCreateSchema, adminArtistCreateSchema } from "@/lib/validation/admin-catalog";
import { escapeRegex } from "@/lib/validation/catalog";

const catalogQuerySchema = z.object({
  entity: z.enum(["artists", "albums", "tracks"]).default("tracks"),
  purpose: z.enum(["records", "artist-options", "album-options"]).default("records"),
  artistId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  artistQuery: z.string().trim().max(120).transform((value) => value || undefined).optional(),
  q: z.string().trim().max(120).transform((value) => value || undefined).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "HIDDEN", "TAKEN_DOWN", "ALL"]).default("ALL"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});

export async function GET(request: Request) {
  try {
    await requirePermission("catalog:manage", request);
    const query = catalogQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid catalog filters." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    if (query.data.entity !== "tracks" && query.data.status === "TAKEN_DOWN") return Response.json({ error: "That status only applies to tracks." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    await connectToDatabase();
    if (query.data.purpose === "artist-options") {
      if (query.data.entity !== "artists") return Response.json({ error: "Artist options require the artists catalog." }, { status: 400, headers: { "Cache-Control": "no-store" } });
      const filter = {
        status: { $ne: "HIDDEN" as const },
        ...(query.data.artistQuery ? { name: new RegExp(escapeRegex(query.data.artistQuery), "i") } : {}),
      };
      const [items, total] = await Promise.all([
        ArtistModel.find(filter).select("name slug status").sort({ name: 1, _id: 1 }).limit(100).lean(),
        ArtistModel.countDocuments(filter),
      ]);
      return Response.json({ items, total }, { headers: { "Cache-Control": "private, no-store" } });
    }
    if (query.data.purpose === "album-options") {
      if (query.data.entity !== "albums" || !query.data.artistId) return Response.json({ error: "Album options require an artist." }, { status: 400, headers: { "Cache-Control": "no-store" } });
      const filter = { primaryArtist: query.data.artistId, status: { $ne: "HIDDEN" as const } };
      const [items, total] = await Promise.all([
        AlbumModel.find(filter).select("title slug status primaryArtist").populate("primaryArtist", "name slug status").sort({ title: 1, _id: 1 }).limit(100).lean(),
        AlbumModel.countDocuments(filter),
      ]);
      return Response.json({ items, total }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const text = query.data.q ? new RegExp(escapeRegex(query.data.q), "i") : null;
    const artistFilter = {
      ...(query.data.status === "ALL" ? {} : { status: query.data.status as ArtistRecord["status"] }),
      ...(text ? { $or: [{ name: text }, { slug: text }, { aliases: text }] } : {}),
    };
    const albumFilter = {
      ...(query.data.status === "ALL" ? {} : { status: query.data.status as AlbumRecord["status"] }),
      ...(text ? { $or: [{ title: text }, { slug: text }] } : {}),
    };
    const trackFilter = {
      ...(query.data.status === "ALL" ? {} : { status: query.data.status as TrackRecord["status"] }),
      ...(text ? { $or: [{ title: text }, { slug: text }, { transliteration: text }] } : {}),
    };
    const options = {
      skip: (query.data.page - 1) * query.data.limit,
      limit: query.data.limit,
      sort: { updatedAt: -1 as const, _id: -1 as const },
    };
    const [items, total] = await Promise.all([
      query.data.entity === "artists"
        ? ArtistModel.find(artistFilter).select("name slug aliases biography status createdAt updatedAt").sort(options.sort).skip(options.skip).limit(options.limit).lean()
        : query.data.entity === "albums"
          ? AlbumModel.find(albumFilter).select("title slug primaryArtist releaseDate status createdAt updatedAt").populate("primaryArtist", "name slug status").sort(options.sort).skip(options.skip).limit(options.limit).lean()
          : TrackModel.find(trackFilter).select("title slug primaryArtist album language transliteration description credits releaseDate status rightsDeclaration createdAt updatedAt").populate("primaryArtist", "name slug status").populate("album", "title slug status").sort(options.sort).skip(options.skip).limit(options.limit).lean(),
      query.data.entity === "artists" ? ArtistModel.countDocuments(artistFilter)
        : query.data.entity === "albums" ? AlbumModel.countDocuments(albumFilter)
          : TrackModel.countDocuments(trackFilter),
    ]);
    return Response.json({ items, total, page: query.data.page, limit: query.data.limit }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load the admin catalog.");
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const actor = await requirePermission("catalog:manage", request);
    const bodySchema = z.discriminatedUnion("entity", [
      z.object({ entity: z.literal("artists"), data: adminArtistCreateSchema }).strict(),
      z.object({ entity: z.literal("albums"), data: adminAlbumCreateSchema }).strict(),
    ]);
    const body = bodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Check the draft catalog fields and try again." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const result = body.data.entity === "artists"
      ? await createAdminCatalogEntity({ entity: "artists", actorId: actor.id, changes: body.data.data })
      : await createAdminCatalogEntity({ entity: "albums", actorId: actor.id, changes: body.data.data });
    return Response.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not create this catalog record.");
  }
}
