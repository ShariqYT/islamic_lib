import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Must be a valid identifier.");

export const libraryPageSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export const historyPageSchema = libraryPageSchema.extend({
  q: z.string().trim().max(120).transform((value) => value || undefined).optional(),
});

export const publicPlaylistSearchSchema = libraryPageSchema.extend({
  q: z.string().trim().max(120).transform((value) => value || undefined).optional(),
});

export const notificationReadSchema = z.object({
  notificationId: objectIdSchema.optional(),
  all: z.literal(true).optional(),
}).strict().refine(
  (value) => Number(value.notificationId !== undefined) + Number(value.all === true) === 1,
  { message: "Choose one notification or mark all notifications as read." },
);

export const favoriteTrackSchema = z.object({ trackId: objectIdSchema });
export const favoriteAlbumSchema = z.object({ albumId: objectIdSchema });
export const followArtistSchema = z.object({ artistId: objectIdSchema });

export const startListeningSessionSchema = z.object({
  trackId: objectIdSchema,
  sessionId: z.string().uuid(),
});

export const updateListeningSessionSchema = z.object({
  secondsPlayed: z.number().finite().min(0).max(7_200),
  completed: z.boolean().optional(),
});

const playlistTitleSchema = z.string().trim().min(1).max(120);
const playlistDescriptionSchema = z.string().trim().max(2_000);
const playlistVisibilitySchema = z.enum(["PUBLIC", "UNLISTED", "PRIVATE"]);

export const createPlaylistSchema = z.object({
  title: playlistTitleSchema,
  description: playlistDescriptionSchema.optional(),
  visibility: playlistVisibilitySchema.default("PRIVATE"),
});

export const updatePlaylistSchema = z.object({
  title: playlistTitleSchema.optional(),
  description: playlistDescriptionSchema.optional(),
  visibility: playlistVisibilitySchema.optional(),
}).refine(
  (value) => value.title !== undefined || value.description !== undefined || value.visibility !== undefined,
  { message: "Provide at least one playlist field to update." },
);

export const playlistIdSchema = objectIdSchema;

export const playlistTrackSchema = z.object({ trackId: objectIdSchema });

export const playlistTrackOrderSchema = z.object({
  trackIds: z.array(objectIdSchema).max(500),
}).superRefine(({ trackIds }, context) => {
  if (new Set(trackIds.map((id) => id.toLowerCase())).size !== trackIds.length) {
    context.addIssue({ code: "custom", path: ["trackIds"], message: "Track identifiers must be unique." });
  }
});

export function isExactPlaylistOrder(currentTrackIds: readonly string[], requestedTrackIds: readonly string[]) {
  if (currentTrackIds.length !== requestedTrackIds.length) return false;
  const current = new Set(currentTrackIds.map((id) => id.toLowerCase()));
  return requestedTrackIds.every((id) => current.has(id.toLowerCase()));
}
