/**
 * Seeds the IslamicLib starter catalog from scripts/seed/islamic-catalog.json.
 *
 *   pnpm seed:catalog -- --dry-run                       validate the data file only (no database needed)
 *   pnpm seed:catalog -- --admin you@example.com         add any missing artists, tracks and lyrics
 *   pnpm seed:catalog -- --admin you@example.com --update  also refresh the words of seeded tracks still awaiting audio
 *
 * Every track is created as a DRAFT with no recording. Upload the audio from Admin → Catalog → (track) →
 * Replace audio, set the reciter as the artist, review the words, then publish. Publishing is blocked until
 * a real recording replaces the placeholder. Running the script again never duplicates or overwrites
 * anything an admin has already changed.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import pkg from "@next/env";
import { PENDING_AUDIO_PREFIX, lyricTextsFor, validateCatalogSeed } from "./seed/validate-catalog.mjs";

const { loadEnvConfig } = pkg;
loadEnvConfig(process.cwd());

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};

const here = path.dirname(fileURLToPath(import.meta.url));
const file = option("file") ?? path.join(here, "seed", "islamic-catalog.json");
const data = JSON.parse(await readFile(file, "utf8"));
const errors = validateCatalogSeed(data);
if (errors.length) {
  process.stderr.write(`The seed file has ${errors.length} problem(s):\n${errors.map((error) => `  • ${error}`).join("\n")}\n`);
  process.exit(1);
}
const lineCount = data.tracks.reduce((total, track) => total + track.lines.length, 0);
process.stdout.write(`Seed file OK: ${data.artists.length} artist(s), ${data.tracks.length} tracks, ${lineCount} lyric lines.\n`);
if (flag("dry-run")) process.exit(0);

const adminEmail = (option("admin") ?? process.env.SEED_ADMIN_EMAIL ?? "").trim().toLowerCase();
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required (set it in .env.local).");

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8_000, bufferCommands: false });
const db = mongoose.connection;
const users = db.collection("users");
const artistsCollection = db.collection("artists");
const tracksCollection = db.collection("tracks");
const lyricsCollection = db.collection("lyrics");
const auditLogs = db.collection("auditlogs");

try {
  const adminQuery = { role: { $in: ["SUPER_ADMIN", "ADMIN"] }, status: "ACTIVE" };
  const admin = adminEmail
    ? await users.findOne({ ...adminQuery, email: adminEmail }, { projection: { _id: 1, email: 1 } })
    : await users.findOne(adminQuery, { projection: { _id: 1, email: 1 }, sort: { createdAt: 1 } });
  if (!admin) {
    throw new Error(adminEmail
      ? `No active ADMIN or SUPER_ADMIN account matches ${adminEmail}.`
      : "No active admin account exists yet. Run pnpm bootstrap:super-admin first, or pass --admin you@example.com.");
  }

  const now = new Date();
  const artistIds = new Map();
  let createdArtists = 0;
  for (const artist of data.artists) {
    const existing = await artistsCollection.findOne({ slug: artist.slug }, { projection: { _id: 1 } });
    if (existing) {
      artistIds.set(artist.slug, existing._id);
      continue;
    }
    const normalizedName = artist.name.normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
    const sameName = await artistsCollection.findOne({ normalizedName }, { projection: { _id: 1 } });
    if (sameName) {
      artistIds.set(artist.slug, sameName._id);
      continue;
    }
    const { insertedId } = await artistsCollection.insertOne({
      name: artist.name,
      normalizedName,
      slug: artist.slug,
      aliases: [],
      biography: artist.biography,
      status: "PUBLISHED",
      createdBy: admin._id,
      createdAt: now,
      updatedAt: now,
    });
    artistIds.set(artist.slug, insertedId);
    createdArtists += 1;
    await auditLogs.insertOne({ actor: admin._id, action: "ARTIST_CREATED", subjectType: "Artist", subjectId: insertedId, summary: `Starter catalog: artist “${artist.name}” added by the seed script.`, createdAt: now });
  }

  let createdTracks = 0;
  let refreshedTracks = 0;
  let skippedTracks = 0;
  for (const track of data.tracks) {
    const fields = {
      title: track.title,
      transliteration: track.transliteration,
      description: track.description,
      credits: track.credits,
      language: track.language,
      instrumentation: track.instrumentation ?? null,
      moods: track.moods,
    };
    const lyricFields = { language: track.language, translationLanguage: track.translationLanguage ?? "English", lines: [], ...lyricTextsFor(track) };
    const existing = await tracksCollection.findOne({ slug: track.slug }, { projection: { _id: 1, status: 1, mediaObjectKey: 1 } });
    if (existing) {
      const stillPending = typeof existing.mediaObjectKey === "string" && existing.mediaObjectKey.startsWith(PENDING_AUDIO_PREFIX) && existing.status === "DRAFT";
      if (flag("update") && stillPending) {
        await tracksCollection.updateOne({ _id: existing._id }, { $set: { ...fields, updatedAt: now } });
        await lyricsCollection.updateOne({ track: existing._id }, { $set: { ...lyricFields, updatedAt: now }, $setOnInsert: { track: existing._id, status: "PUBLISHED", submittedBy: admin._id, createdAt: now } }, { upsert: true });
        refreshedTracks += 1;
      } else {
        skippedTracks += 1;
      }
      continue;
    }
    const { insertedId } = await tracksCollection.insertOne({
      ...fields,
      slug: track.slug,
      primaryArtist: artistIds.get(track.artist),
      featuredArtists: [],
      album: null,
      durationSeconds: 1,
      releaseDate: null,
      mediaObjectKey: `${PENDING_AUDIO_PREFIX}${track.slug}`,
      status: "DRAFT",
      rightsDeclaredBy: admin._id,
      rightsDeclaration: true,
      offlineAllowed: false,
      downloadAllowed: false,
      createdAt: now,
      updatedAt: now,
    });
    // Lyrics are stored as published so they appear the moment an admin publishes the track; a DRAFT track is never public.
    await lyricsCollection.insertOne({ track: insertedId, ...lyricFields, status: "PUBLISHED", submittedBy: admin._id, createdAt: now, updatedAt: now });
    await auditLogs.insertOne({ actor: admin._id, action: "TRACK_CREATED", subjectType: "Track", subjectId: insertedId, summary: `Starter catalog: “${track.title}” added as a draft awaiting audio.`, createdAt: now });
    createdTracks += 1;
  }

  process.stdout.write([
    `Seeded as ${admin.email}:`,
    `  artists created: ${createdArtists}`,
    `  draft tracks created: ${createdTracks}${refreshedTracks ? `, refreshed: ${refreshedTracks}` : ""}, already present: ${skippedTracks}`,
    "Next: open Admin → Catalog, filter by Draft, upload each recording (Replace audio), set the reciter as the artist, review the words with a scholar, and publish.",
    "",
  ].join("\n"));
} finally {
  await mongoose.disconnect();
}
