import "server-only";
import { slugCandidates } from "@/lib/catalog/slug";
import { normalizeMoods } from "@/lib/catalog/sound";
import mongoose, { Types } from "mongoose";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { AuditLogModel } from "@/models/audit-log";
import { TrackModel } from "@/models/track";
import { AlbumFavoriteModel } from "@/models/album-favorite";
import { CopyrightReportModel } from "@/models/copyright-report";
import { FavoriteModel } from "@/models/favorite";
import { FollowModel } from "@/models/follow";
import { ListeningHistoryModel } from "@/models/listening-history";
import { LyricModel } from "@/models/lyric";
import { PlaylistModel } from "@/models/playlist";
import { SubmissionModel } from "@/models/submission";
import { createPrivateAudioReadUrl } from "@/lib/storage/r2";
import { enqueueStorageCleanup, processStorageCleanup } from "@/lib/storage/cleanup";
import { UserPlayerStateModel } from "@/models/user-player-state";
import { removeDeletedTrackFromQueue } from "@/lib/player/remove-deleted-track";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";
import { connectToDatabase } from "@/lib/db/connect";
import { canChangeCatalogStatus, canDeleteCatalogRecord, catalogSlugBase, type AdminCatalogEntity } from "@/lib/catalog/admin-rules";
import type { adminAlbumCreateSchema, adminAlbumUpdateSchema, adminArtistCreateSchema, adminArtistUpdateSchema, adminTrackUpdateSchema } from "@/lib/validation/admin-catalog";
import type { z } from "zod";

export class CatalogAdminError extends Error {
  constructor(readonly status: 400 | 404 | 409, message: string) {
    super(message);
    this.name = "CatalogAdminError";
  }
}

type ArtistUpdate = z.infer<typeof adminArtistUpdateSchema>;
type AlbumUpdate = z.infer<typeof adminAlbumUpdateSchema>;
type TrackUpdate = z.infer<typeof adminTrackUpdateSchema>;
type ArtistCreate = z.infer<typeof adminArtistCreateSchema>;
type AlbumCreate = z.infer<typeof adminAlbumCreateSchema>;

function timestampTag(milliseconds: number, brackets: "line" | "word") {
  const minutes = Math.floor(milliseconds / 60_000);
  const seconds = Math.floor(milliseconds / 1_000) % 60;
  const fraction = String(Math.floor(milliseconds % 1_000)).padStart(3, "0");
  const stamp = `${minutes}:${String(seconds).padStart(2, "0")}.${fraction}`;
  return brackets === "line" ? `[${stamp}]` : `<${stamp}>`;
}

function serializeTimedText(text: string, lineStartMs: number, wordStartMs?: number[]) {
  const words = text.match(/\S+/gu) ?? [];
  const body = wordStartMs?.length === words.length
    ? text.replace(/\S+/gu, (word, offset: number) => {
      const index = (text.slice(0, offset).match(/\S+/gu) ?? []).length;
      return `${timestampTag(wordStartMs[index], "word")}${word}`;
    })
    : text;
  return `${timestampTag(lineStartMs, "line")} ${body}`;
}

export function editableLyricsText(lyric: {
  lines?: Array<{ startMs: number; text: string; wordStartMs?: number[] }>;
  unsyncedText?: string;
} | null) {
  return [
    ...(lyric?.lines ?? []).map((line) => serializeTimedText(line.text, line.startMs, line.wordStartMs)),
    ...(lyric?.unsyncedText ? [lyric.unsyncedText] : []),
  ].join("\n");
}

export function editableTranslationText(lyric: {
  lines?: Array<{ startMs: number; translation?: string; translationWordStartMs?: number[] }>;
  unsyncedTranslation?: string;
} | null) {
  return [
    ...(lyric?.lines ?? []).flatMap((line) => line.translation
      ? [serializeTimedText(line.translation, line.startMs, line.translationWordStartMs)]
      : []),
    ...(lyric?.unsyncedTranslation ? [lyric.unsyncedTranslation] : []),
  ].join("\n");
}

function timestampedTranslations(value: string) {
  const rows = new Map<number, { text: string; wordStartMs?: number[] }>();
  const lineStamp = /^\[(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?\]\s*(.*)$/u;
  const wordStamp = /<(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?>/gu;
  for (const rawLine of value.split(/\r?\n/u)) {
    const match = lineStamp.exec(rawLine);
    if (!match) continue;
    const startMs = timestampMilliseconds(match);
    const body = match[4];
    const wordMatches = [...body.matchAll(wordStamp)];
    const text = body.replace(wordStamp, "").replace(/\s+/gu, " ").trim();
    if (!text) continue;
    const words = text.split(/\s+/u);
    const wordStartMs = wordMatches.length === words.length
      ? wordMatches.map(timestampMilliseconds)
      : undefined;
    rows.set(startMs, { text, ...(wordStartMs ? { wordStartMs } : {}) });
  }
  return rows;
}

function timestampMilliseconds(match: RegExpMatchArray) {
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const milliseconds = Number((match[3] ?? "0").padEnd(3, "0"));
  return (minutes * 60 + seconds) * 1_000 + milliseconds;
}

async function nextUniqueSlug(base: string, maxLength: number, isTaken: (slug: string) => Promise<boolean>) {
  for (let suffix = 1; suffix <= 500; suffix += 1) {
    const ending = suffix === 1 ? "" : `-${suffix}`;
    const candidate = `${base.slice(0, maxLength - ending.length).replace(/-+$/g, "")}${ending}`;
    if (!await isTaken(candidate)) return candidate;
  }
  throw new CatalogAdminError(409, "A unique catalog slug could not be generated.");
}

export async function createAdminCatalogEntity(input: {
  entity: "artists";
  actorId: string;
  changes: ArtistCreate;
} | {
  entity: "albums";
  actorId: string;
  changes: AlbumCreate;
}) {
  await connectToDatabase();
  const actorId = new Types.ObjectId(input.actorId);
  const session = await mongoose.startSession();
  let result: { entity: "artists" | "albums"; id: string; slug: string; status: "DRAFT" } | null = null;
  try {
    await session.withTransaction(async () => {
      if (input.entity === "artists") {
        const normalizedName = input.changes.name.toLocaleLowerCase();
        const duplicate = await ArtistModel.exists({ normalizedName }).session(session);
        if (duplicate) throw new CatalogAdminError(409, "An artist with that name already exists.");
        const base = catalogSlugBase(input.changes.name);
        if (!base) throw new CatalogAdminError(400, "This artist name cannot be used to build a URL.");
        const slug = await nextUniqueSlug(base, 140, async (candidate) => Boolean(await ArtistModel.exists({ slug: candidate }).session(session)));
        const [artist] = await ArtistModel.create([{
          name: input.changes.name,
          normalizedName,
          slug,
          aliases: input.changes.aliases,
          ...(input.changes.biography ? { biography: input.changes.biography } : {}),
          status: "DRAFT",
          createdBy: actorId,
        }], { session });
        await AuditLogModel.create([{
          actor: actorId,
          action: "ARTIST_CREATED",
          subjectType: "Artist",
          subjectId: artist._id,
          summary: "Draft artist catalog record created.",
        }], { session });
        result = { entity: "artists", id: artist._id.toString(), slug: artist.slug, status: "DRAFT" };
        return;
      }

      const artistId = new Types.ObjectId(input.changes.primaryArtistId);
      const artist = await ArtistModel.findOne({ _id: artistId, status: { $ne: "HIDDEN" } }).select("slug status").session(session).lean();
      if (!artist) throw new CatalogAdminError(404, "Choose an existing artist that is not hidden.");
      const normalizedTitle = input.changes.title.toLocaleLowerCase();
      const duplicate = await AlbumModel.exists({ primaryArtist: artistId, normalizedTitle }).session(session);
      if (duplicate) throw new CatalogAdminError(409, "This artist already has an album with that title.");
      const titleSlug = catalogSlugBase(input.changes.title);
      if (!titleSlug) throw new CatalogAdminError(400, "This album title cannot be used to build a URL.");
      const base = `${artist.slug}-${titleSlug}`;
      const slug = await nextUniqueSlug(base, 200, async (candidate) => Boolean(await AlbumModel.exists({ slug: candidate }).session(session)));
      const [album] = await AlbumModel.create([{
        title: input.changes.title,
        normalizedTitle,
        slug,
        primaryArtist: artistId,
        releaseDate: input.changes.releaseDate ? new Date(`${input.changes.releaseDate}T00:00:00.000Z`) : null,
        status: "DRAFT",
        createdBy: actorId,
      }], { session });
      await AuditLogModel.create([{
        actor: actorId,
        action: "ALBUM_CREATED",
        subjectType: "Album",
        subjectId: album._id,
        summary: "Draft album catalog record created.",
      }], { session });
      result = { entity: "albums", id: album._id.toString(), slug: album.slug, status: "DRAFT" };
    });
    if (!result) throw new CatalogAdminError(409, "The catalog record could not be created.");
    return result;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      throw new CatalogAdminError(409, "A catalog record with that name or URL already exists.");
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function getAdminTrackDetails(id: string) {
  await connectToDatabase();
  const objectId = new Types.ObjectId(id);
  const track = await TrackModel.findById(objectId)
    .select("title slug primaryArtist album language transliteration description credits durationSeconds releaseDate status rightsDeclaration offlineAllowed downloadAllowed recordingType instrumentation moods +mediaObjectKey +artworkObjectKey")
    .populate("primaryArtist", "name slug status")
    .populate("album", "title slug status")
    .lean();
  if (!track) return null;
  const lyric = await LyricModel.findOne({ track: objectId }).lean();
  // Metadata stays editable even when private storage is unreachable; the previews are simply omitted.
  const awaitingAudio = track.mediaObjectKey.startsWith("pending-audio/");
  const [audioUrl, artworkUrl] = await Promise.all([
    awaitingAudio ? Promise.resolve(null) : createPrivateAudioReadUrl(track.mediaObjectKey, 180).catch(() => null),
    track.artworkObjectKey ? createPrivateAudioReadUrl(track.artworkObjectKey, 180).catch(() => null) : Promise.resolve(null),
  ]);
  const primaryArtist = track.primaryArtist as unknown as { _id: Types.ObjectId; name: string; slug: string; status: string };
  const album = track.album as unknown as { _id: Types.ObjectId; title: string; slug: string; status: string } | null;

  return {
    item: {
      _id: track._id.toString(),
      title: track.title,
      slug: track.slug,
      primaryArtistId: primaryArtist._id.toString(),
      primaryArtistName: primaryArtist.name,
      primaryArtistStatus: primaryArtist.status,
      albumId: album?._id.toString() ?? "",
      albumTitle: album?.title ?? "",
      albumStatus: album?.status ?? "",
      language: track.language,
      transliteration: track.transliteration ?? "",
      description: track.description ?? "",
      credits: track.credits ?? "",
      releaseDate: track.releaseDate?.toISOString() ?? "",
      status: track.status,
      rightsDeclaration: track.rightsDeclaration,
      offlineAllowed: track.offlineAllowed,
      downloadAllowed: track.downloadAllowed === true,
      recordingType: track.recordingType ?? "NASHEED",
      instrumentation: track.instrumentation ?? "",
      moods: normalizeMoods(track.moods),
      durationSeconds: track.durationSeconds,
      audioUrl,
      awaitingAudio,
      artworkUrl,
      hasArtwork: Boolean(track.artworkObjectKey),
    },
    lyrics: editableLyricsText(lyric),
    translation: editableTranslationText(lyric),
    translationLanguage: lyric?.translationLanguage ?? "",
  };
}

export async function updateAdminCatalogEntity(input: {
  entity: AdminCatalogEntity;
  id: string;
  actorId: string;
  changes: ArtistUpdate | AlbumUpdate | TrackUpdate;
}) {
  await connectToDatabase();
  const id = new Types.ObjectId(input.id);
  const actorId = new Types.ObjectId(input.actorId);
  const session = await mongoose.startSession();
  let result: { status: string; changed: boolean } = { status: "DRAFT", changed: false };

  try {
    await session.withTransaction(async () => {
      let currentStatus = "";
      const set: Record<string, unknown> = {};
      let action: "ARTIST_UPDATED" | "ALBUM_UPDATED" | "TRACK_UPDATED" | "TRACK_PUBLISHED";
      let subjectType: string;
      let summary: string;

      if (input.entity === "artists") {
        const artist = await ArtistModel.findById(id).select("name slug aliases biography status updatedAt normalizedName").session(session).lean();
        if (!artist) throw new CatalogAdminError(404, "Artist not found.");
        currentStatus = artist.status;
        const changes = input.changes as ArtistUpdate;
        if (changes.name !== undefined) {
          const normalizedName = changes.name.trim().toLocaleLowerCase();
          const duplicate = await ArtistModel.exists({ normalizedName, _id: { $ne: id } }).session(session);
          if (duplicate) throw new CatalogAdminError(409, "An artist with that name already exists.");
          set.name = changes.name;
          set.normalizedName = normalizedName;
        }
        if (changes.aliases !== undefined) set.aliases = [...new Set(changes.aliases.map((alias) => alias.trim()).filter(Boolean))];
        if (changes.biography !== undefined) set.biography = changes.biography;
        if (changes.status !== undefined) {
          if (!canChangeCatalogStatus("artists", currentStatus, changes.status)) throw new CatalogAdminError(409, "This artist status cannot be changed.");
          set.status = changes.status;
        }
        action = "ARTIST_UPDATED";
        subjectType = "Artist";
        summary = `Artist catalog record updated${changes.status ? ` (${changes.status}).` : "."}`;
      } else if (input.entity === "albums") {
        const album = await AlbumModel.findById(id).select("title slug primaryArtist releaseDate status updatedAt normalizedTitle").session(session).lean();
        if (!album) throw new CatalogAdminError(404, "Album not found.");
        currentStatus = album.status;
        const changes = input.changes as AlbumUpdate;
        if (changes.title !== undefined) {
          const normalizedTitle = changes.title.trim().toLocaleLowerCase();
          const duplicate = await AlbumModel.exists({ primaryArtist: album.primaryArtist, normalizedTitle, _id: { $ne: id } }).session(session);
          if (duplicate) throw new CatalogAdminError(409, "This artist already has an album with that title.");
          set.title = changes.title;
          set.normalizedTitle = normalizedTitle;
        }
        if (changes.releaseDate !== undefined) set.releaseDate = changes.releaseDate ? new Date(`${changes.releaseDate}T00:00:00.000Z`) : null;
        if (changes.status !== undefined) {
          if (!canChangeCatalogStatus("albums", currentStatus, changes.status)) throw new CatalogAdminError(409, "This album status cannot be changed.");
          if (changes.status === "PUBLISHED" && currentStatus !== "PUBLISHED") {
            const artist = await ArtistModel.findOne({ _id: album.primaryArtist, status: "PUBLISHED" }).select("_id").session(session).lean();
            if (!artist) throw new CatalogAdminError(409, "Publish the album's artist before publishing this album.");
          }
          set.status = changes.status;
        }
        action = "ALBUM_UPDATED";
        subjectType = "Album";
        summary = `Album catalog record updated${changes.status ? ` (${changes.status}).` : "."}`;
      } else {
        const track = await TrackModel.findById(id).select("title slug primaryArtist album language transliteration description credits durationSeconds releaseDate status rightsDeclaration rightsDeclaredBy offlineAllowed updatedAt +mediaObjectKey").session(session).lean();
        if (!track) throw new CatalogAdminError(404, "Track not found.");
        currentStatus = track.status;
        const changes = input.changes as TrackUpdate;
        if (changes.slug !== undefined && changes.slug !== track.slug) {
          if (await TrackModel.exists({ slug: { $in: slugCandidates(changes.slug) }, _id: { $ne: id } }).session(session)) {
            throw new CatalogAdminError(409, "This URL slug is already used by another track.");
          }
          set.slug = changes.slug;
        }
        if (changes.title !== undefined) set.title = changes.title;
        if (changes.transliteration !== undefined) set.transliteration = changes.transliteration;
        if (changes.description !== undefined) set.description = changes.description;
        if (changes.credits !== undefined) set.credits = changes.credits;
        if (changes.language !== undefined) set.language = changes.language;
        if (changes.releaseDate !== undefined) set.releaseDate = changes.releaseDate ? new Date(`${changes.releaseDate}T00:00:00.000Z`) : null;
        if (changes.offlineAllowed !== undefined) set.offlineAllowed = changes.offlineAllowed;
        if (changes.downloadAllowed !== undefined) set.downloadAllowed = changes.downloadAllowed;
        if (changes.recordingType !== undefined) set.recordingType = changes.recordingType;
        if (changes.instrumentation !== undefined) set.instrumentation = changes.instrumentation || null;
        if (changes.moods !== undefined) set.moods = normalizeMoods(changes.moods);
        const nextArtistId = changes.primaryArtistId ? new Types.ObjectId(changes.primaryArtistId) : track.primaryArtist;
        if (changes.primaryArtistId) {
          const artist = await ArtistModel.findOne({ _id: nextArtistId, status: { $ne: "HIDDEN" } }).select("_id").session(session).lean();
          if (!artist) throw new CatalogAdminError(404, "Choose an existing artist that is not hidden.");
          set.primaryArtist = nextArtistId;
        }
        if (changes.albumId !== undefined) {
          const albumId = changes.albumId ? new Types.ObjectId(changes.albumId) : null;
          if (albumId) {
            const album = await AlbumModel.findOne({ _id: albumId, primaryArtist: nextArtistId, status: { $ne: "HIDDEN" } }).select("_id").session(session).lean();
            if (!album) throw new CatalogAdminError(409, "Choose an album linked to the selected artist.");
          }
          set.album = albumId;
        } else if (changes.primaryArtistId && track.album) {
          const album = await AlbumModel.findOne({ _id: track.album, primaryArtist: nextArtistId }).select("_id").session(session).lean();
          if (!album) set.album = null;
        }
        if (changes.status !== undefined) {
          if (!canChangeCatalogStatus("tracks", currentStatus, changes.status)) throw new CatalogAdminError(409, "Copyright takedowns cannot be reversed in catalog management.");
          if (changes.status === "PUBLISHED" && currentStatus !== "PUBLISHED") {
            if (!track.rightsDeclaration || !track.mediaObjectKey) throw new CatalogAdminError(409, "Verified audio and a rights declaration are required before publication.");
            // Placeholder-backed tracks remain drafts until a real recording is uploaded.
            if (track.mediaObjectKey.startsWith("pending-audio/")) throw new CatalogAdminError(409, "This track has no recording yet. Upload the audio with “Replace audio”, then publish.");
            const artist = await ArtistModel.findOne({ _id: nextArtistId, status: "PUBLISHED" }).select("_id").session(session).lean();
            if (!artist) throw new CatalogAdminError(409, "Publish the track's artist before publishing this track.");
            const nextAlbumId = changes.albumId !== undefined ? (changes.albumId ? new Types.ObjectId(changes.albumId) : null) : (set.album ?? track.album);
            if (nextAlbumId) {
              const album = await AlbumModel.findOne({ _id: nextAlbumId, primaryArtist: nextArtistId, status: "PUBLISHED" }).select("_id").session(session).lean();
              if (!album) throw new CatalogAdminError(409, "Publish the track's linked album before publishing this track.");
            }
          }
          set.status = changes.status;
        }
        action = changes.status === "PUBLISHED" && currentStatus !== "PUBLISHED" ? "TRACK_PUBLISHED" : "TRACK_UPDATED";
        subjectType = "Track";
        if (changes.lyrics !== undefined || changes.translation !== undefined || changes.translationLanguage !== undefined || changes.language !== undefined) {
          const existingLyric = await LyricModel.findOne({ track: id }).session(session).lean();
          const lyricsText = changes.lyrics ?? editableLyricsText(existingLyric);
          const translationText = changes.translation ?? editableTranslationText(existingLyric);
          if (lyricsText.trim() || translationText.trim()) {
            const parsed = parseSubmissionLyrics(lyricsText, translationText, track.durationSeconds);
            const timedTranslations = timestampedTranslations(translationText);
            if (timedTranslations.size) {
              parsed.lines = parsed.lines.map((line) => {
                const translation = timedTranslations.get(line.startMs);
                const withoutTranslation = { ...line };
                delete withoutTranslation.translation;
                delete withoutTranslation.translationWordStartMs;
                return translation ? { ...withoutTranslation, translation: translation.text, translationWordStartMs: translation.wordStartMs } : withoutTranslation;
              });
            }
            const lyricStatus = existingLyric?.status ?? (currentStatus === "PUBLISHED" ? "PUBLISHED" : "DRAFT");
            const lyricUpdate: Record<string, unknown> = { $set: {
              language: changes.language ?? track.language,
              ...(changes.translationLanguage !== undefined
                ? changes.translationLanguage ? { translationLanguage: changes.translationLanguage } : {}
                : existingLyric?.translationLanguage ? { translationLanguage: existingLyric.translationLanguage } : {}),
              lines: parsed.lines,
              unsyncedText: parsed.unsyncedText,
              unsyncedTranslation: parsed.unsyncedTranslation,
              status: lyricStatus,
              submittedBy: existingLyric?.submittedBy ?? track.rightsDeclaredBy,
            } };
            if (changes.translationLanguage === "") lyricUpdate.$unset = { translationLanguage: "" };
            await LyricModel.updateOne(
              { track: id },
              lyricUpdate,
              { upsert: true, session, setDefaultsOnInsert: true },
            );
          } else {
            await LyricModel.deleteOne({ track: id }, { session });
          }
          set.updatedAt = new Date();
        }
        summary = action === "TRACK_PUBLISHED"
          ? "Track published through the admin catalog."
          : `Track metadata${changes.lyrics !== undefined || changes.translation !== undefined ? " and lyrics" : ""} updated${changes.status ? ` (${changes.status}).` : "."}`;
      }

      if (!Object.keys(set).length) {
        result = { status: currentStatus, changed: false };
        return;
      }
      const changed = input.entity === "artists"
        ? await ArtistModel.updateOne({ _id: id, status: currentStatus as "DRAFT" | "PUBLISHED" | "HIDDEN" }, { $set: set }, { session })
        : input.entity === "albums"
          ? await AlbumModel.updateOne({ _id: id, status: currentStatus as "DRAFT" | "PUBLISHED" | "HIDDEN" }, { $set: set }, { session })
          : await TrackModel.updateOne({ _id: id, status: currentStatus as "DRAFT" | "PUBLISHED" | "HIDDEN" | "TAKEN_DOWN" }, { $set: set }, { session });
      if (!changed.matchedCount) throw new CatalogAdminError(409, "This catalog record changed during the update. Reload and retry.");
      if (changed.modifiedCount) {
        await AuditLogModel.create([{ actor: actorId, action, subjectType, subjectId: id, summary }], { session });
      }
      result = { status: String(set.status ?? currentStatus), changed: changed.modifiedCount > 0 };
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function deleteAdminCatalogEntity(input: { entity: AdminCatalogEntity; id: string; actorId: string }) {
  await connectToDatabase();
  const id = new Types.ObjectId(input.id);
  const actorId = new Types.ObjectId(input.actorId);
  const session = await mongoose.startSession();
  let storageKeys: string[] = [];
  let affectedPlaylists = 0;

  try {
    await session.withTransaction(async () => {
      let status = "";
      let subjectType: "Artist" | "Album" | "Track";
      let action: "ARTIST_DELETED" | "ALBUM_DELETED" | "TRACK_DELETED";
      let summary: string;

      if (input.entity === "artists") {
        const artist = await ArtistModel.findById(id).select("status +artworkObjectKey").session(session).lean();
        if (!artist) throw new CatalogAdminError(404, "Artist not found.");
        status = artist.status;
        if (!canDeleteCatalogRecord(status)) throw new CatalogAdminError(409, "Only draft or hidden catalog records can be deleted. Hide a published record first.");
        if (await AlbumModel.exists({ primaryArtist: id }).session(session)) throw new CatalogAdminError(409, "This artist still has linked albums and cannot be deleted. Hide it if it should not appear publicly.");
        if (await TrackModel.exists({ $or: [{ primaryArtist: id }, { featuredArtists: id }] }).session(session)) throw new CatalogAdminError(409, "This artist is still linked to tracks and cannot be deleted. Hide it if it should not appear publicly.");
        // Submissions retain their original artistName and review metadata. Detach
        // only the deleted catalog reference, without changing review timestamps.
        const detached = await SubmissionModel.updateMany(
          { artist: id },
          { $set: { artist: null } },
          { session, timestamps: false },
        );
        await FollowModel.deleteMany({ artist: id }, { session });
        storageKeys = [artist.artworkObjectKey].filter((key): key is string => Boolean(key));
        subjectType = "Artist";
        action = "ARTIST_DELETED";
        summary = `Draft or hidden artist deleted; ${detached.modifiedCount} submission reference${detached.modifiedCount === 1 ? "" : "s"} detached, with review history retained.`;
        const deleted = await ArtistModel.deleteOne({ _id: id, status }, { session });
        if (deleted.deletedCount !== 1) throw new CatalogAdminError(409, "This artist changed during deletion. Reload and retry.");
      } else if (input.entity === "albums") {
        const album = await AlbumModel.findById(id).select("status +artworkObjectKey").session(session).lean();
        if (!album) throw new CatalogAdminError(404, "Album not found.");
        status = album.status;
        if (!canDeleteCatalogRecord(status)) throw new CatalogAdminError(409, "Only draft or hidden catalog records can be deleted. Hide a published record first.");
        if (await TrackModel.exists({ album: id }).session(session)) throw new CatalogAdminError(409, "This album still has tracks. Delete eligible tracks first or hide the album.");
        await AlbumFavoriteModel.deleteMany({ album: id }, { session });
        storageKeys = [album.artworkObjectKey].filter((key): key is string => Boolean(key));
        subjectType = "Album";
        action = "ALBUM_DELETED";
        summary = "Unreferenced draft or hidden album catalog record deleted.";
        const deleted = await AlbumModel.deleteOne({ _id: id, status }, { session });
        if (deleted.deletedCount !== 1) throw new CatalogAdminError(409, "This album changed during deletion. Reload and retry.");
      } else {
        const track = await TrackModel.findById(id).select("status +mediaObjectKey +artworkObjectKey").session(session).lean();
        if (!track) throw new CatalogAdminError(404, "Track not found.");
        status = track.status;
        if (!canDeleteCatalogRecord(status) && status !== "PUBLISHED") throw new CatalogAdminError(409, "Rights-taken-down tracks cannot be deleted from the catalog.");
        if (await CopyrightReportModel.exists({ track: id }).session(session)) throw new CatalogAdminError(409, "A copyright report references this track. Keep it for rights-review history.");

        const playlists = await PlaylistModel.find({ "tracks.track": id }).select("tracks +revision").session(session).lean();
        for (const playlist of playlists) {
          const tracks = playlist.tracks
            .filter((entry) => entry.track.toString() !== id.toString())
            .map((entry, position) => ({ track: entry.track, addedAt: entry.addedAt, position }));
          const changed = await PlaylistModel.updateOne(
            { _id: playlist._id, "tracks.track": id },
            { $set: { tracks }, $inc: { revision: 1 } },
            { session },
          );
          if (!changed.matchedCount) throw new CatalogAdminError(409, "A playlist changed during deletion. Reload and retry.");
        }
        affectedPlaylists = playlists.length;
        await FavoriteModel.deleteMany({ track: id }, { session });
        await ListeningHistoryModel.deleteMany({ track: id }, { session });
        await LyricModel.deleteMany({ track: id }, { session });
        const playerStates = await UserPlayerStateModel.find({ tracks: id }).select("tracks currentIndex positionSeconds").session(session).lean();
        for (const state of playerStates) {
          const { tracks, currentIndex, currentRemoved } = removeDeletedTrackFromQueue(state.tracks, state.currentIndex, id.toString());
          await UserPlayerStateModel.updateOne({ _id: state._id }, { $set: { tracks, currentIndex, ...(currentRemoved ? { positionSeconds: 0 } : {}) } }, { session });
        }
        // The originating submission may still point at earlier files (for example cover art replaced later);
        // purge those too so deleting a recording leaves nothing behind in R2.
        const sourceSubmissions = await SubmissionModel.find({ publishedTrack: id }).select("+audioObjectKey +artworkObjectKey +uploadObjectKey +uploadArtworkObjectKey").session(session).lean();
        await SubmissionModel.updateMany(
          { publishedTrack: id },
          { $set: { publishedTrack: null }, $unset: { audioObjectKey: "", artworkObjectKey: "", uploadObjectKey: "", uploadArtworkObjectKey: "" } },
          { session },
        );
        storageKeys = [
          track.mediaObjectKey,
          track.artworkObjectKey,
          ...sourceSubmissions.flatMap((submission) => [submission.audioObjectKey, submission.artworkObjectKey, submission.uploadObjectKey, submission.uploadArtworkObjectKey]),
        ].filter((key): key is string => Boolean(key));
        subjectType = "Track";
        action = "TRACK_DELETED";
        summary = `Track without a copyright report deleted; ${affectedPlaylists} playlist${affectedPlaylists === 1 ? "" : "s"} updated.`;
        const deleted = await TrackModel.deleteOne({ _id: id, status }, { session });
        if (deleted.deletedCount !== 1) throw new CatalogAdminError(409, "This track changed during deletion. Reload and retry.");
      }

      await enqueueStorageCleanup(storageKeys, session);
      await AuditLogModel.create([{ actor: actorId, action, subjectType, subjectId: id, summary }], { session });
    });
  } finally {
    await session.endSession();
  }

  // The transaction has already saved every task, so a crash or R2 failure is retryable.
  const cleanup = await processStorageCleanup().catch(() => null);
  return { deleted: true, affectedPlaylists, cleanupFailures: cleanup ? cleanup.failed : 1, cleanupQueued: storageKeys.length > 0 };

}
