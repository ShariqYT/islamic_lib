/**
 * Validation for scripts/seed/islamic-catalog.json. Shared by the seed script and tests/seed-catalog.test.ts,
 * which also checks these lists against the app's own enums so the two cannot drift apart.
 */
export const seedLanguages = ["Arabic", "Bengali", "English", "Malay", "Turkish", "Urdu", "Other"];
export const seedMoods = ["CALM", "SLEEP", "FOCUS", "KIDS", "RAMADAN", "EID"];
export const seedInstrumentation = ["VOCALS_ONLY", "DAFF", "INSTRUMENTS"];
export const PENDING_AUDIO_PREFIX = "pending-audio/";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const arabicScript = /[\u0600-\u06FF]/;

export function validateCatalogSeed(data) {
  const errors = [];
  const fail = (message) => errors.push(message);
  if (!data || typeof data !== "object") return ["The seed file must contain a JSON object."];
  const artists = Array.isArray(data.artists) ? data.artists : [];
  const tracks = Array.isArray(data.tracks) ? data.tracks : [];
  if (!artists.length) fail("At least one artist is required.");
  if (!tracks.length) fail("At least one track is required.");

  const artistSlugs = new Set();
  for (const artist of artists) {
    if (!slugPattern.test(artist?.slug ?? "")) fail(`Artist slug "${artist?.slug}" is not a valid slug.`);
    if (artistSlugs.has(artist.slug)) fail(`Artist slug "${artist.slug}" is duplicated.`);
    artistSlugs.add(artist.slug);
    if (typeof artist.name !== "string" || !artist.name.trim() || artist.name.length > 120) fail(`Artist "${artist.slug}" needs a name of up to 120 characters.`);
    if (artist.biography && artist.biography.length > 4000) fail(`Artist "${artist.slug}" biography is longer than 4,000 characters.`);
  }

  const trackSlugs = new Set();
  for (const track of tracks) {
    const label = track?.slug ?? "(missing slug)";
    if (!slugPattern.test(track?.slug ?? "") || track.slug.length > 200) fail(`Track slug "${label}" is not a valid slug.`);
    if (trackSlugs.has(track.slug)) fail(`Track slug "${label}" is duplicated.`);
    trackSlugs.add(track.slug);
    if (typeof track.title !== "string" || !track.title.trim() || track.title.length > 180) fail(`Track "${label}" needs a title of up to 180 characters.`);
    if (!artistSlugs.has(track.artist)) fail(`Track "${label}" references unknown artist "${track.artist}".`);
    if (!seedLanguages.includes(track.language)) fail(`Track "${label}" has an unsupported language "${track.language}".`);
    if (track.transliteration && track.transliteration.length > 300) fail(`Track "${label}" transliteration is longer than 300 characters.`);
    if (!track.description || track.description.length > 4000) fail(`Track "${label}" needs a description of up to 4,000 characters.`);
    if (!track.credits || track.credits.length > 2000) fail(`Track "${label}" needs credits (poet or source) of up to 2,000 characters.`);
    if (!track.source) fail(`Track "${label}" needs a source reference.`);
    if (track.instrumentation && !seedInstrumentation.includes(track.instrumentation)) fail(`Track "${label}" has unknown instrumentation "${track.instrumentation}".`);
    if (!Array.isArray(track.moods) || track.moods.length > 4 || track.moods.some((mood) => !seedMoods.includes(mood))) fail(`Track "${label}" moods must be up to four of ${seedMoods.join(", ")}.`);
    if (!Array.isArray(track.lines) || !track.lines.length) {
      fail(`Track "${label}" has no lyric lines.`);
      continue;
    }
    track.lines.forEach((line, index) => {
      const where = `Track "${label}" line ${index + 1}`;
      if (typeof line?.text !== "string" || !line.text.trim()) fail(`${where} has no text.`);
      else if ((track.language === "Arabic" || track.language === "Urdu") && !arabicScript.test(line.text)) fail(`${where} should be written in Arabic script.`);
      if (typeof line?.translation !== "string" || !line.translation.trim()) fail(`${where} has no translation.`);
      if (typeof line?.transliteration !== "string" || !line.transliteration.trim()) fail(`${where} has no transliteration.`);
      if (/\n/.test(`${line?.text}${line?.translation}${line?.transliteration}`)) fail(`${where} must be a single line.`);
    });
  }
  return errors;
}

/** Builds the stored lyric text: one original line per row and the matching translation on the same row. */
export function lyricTextsFor(track) {
  return {
    unsyncedText: track.lines.map((line) => line.text.trim()).join("\n"),
    unsyncedTranslation: track.lines.map((line) => line.translation.trim()).join("\n"),
  };
}
