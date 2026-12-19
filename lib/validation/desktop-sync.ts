import { z } from "zod";

// Only portable identifiers are accepted: native track IDs are absolute paths.
export const portableTrackId = z.string().regex(/^(?:local:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|online:[0-9a-f]{24})$/i);
const uuid = z.string().uuid();
const text = z.string().max(300);
const track = z.object({
  id: portableTrackId,
  title: text,
  reciter: text,
  album: text,
  duration: z.number().finite().min(0).max(86400),
  source: z.enum(["local", "online"]),
  onlineId: z.string().regex(/^[0-9a-f]{24}$/i).optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/i).max(200).optional(),
  year: z.number().int().min(0).max(9999).optional(),
}).strict().superRefine((value, context) => {
  if (value.source === "local" && (!value.id.startsWith("local:") || value.onlineId || value.slug)) {
    context.addIssue({ code: "custom", message: "Invalid local track identity." });
  }
  if (value.source === "online" && (!value.onlineId || value.id.toLowerCase() !== `online:${value.onlineId.toLowerCase()}`)) {
    context.addIssue({ code: "custom", message: "Invalid catalog track identity." });
  }
});
const settings = z.object({
  theme: z.enum(["watermelon", "midnight", "obsidian", "aurora", "dune", "paper", "rose", "ocean", "amethyst", "forest", "mist", "ivory", "rose-light", "indigo", "ember", "mint"]),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  surfaceMaterial: z.enum(["soft", "glass", "acrylic", "frost", "clay", "paper", "prismatic", "slate", "walnut"]),
  appearanceMode: z.enum(["system", "light", "dark"]),
  powerMode: z.enum(["power-saver", "balanced", "performance"]),
  volume: z.number().finite().min(0).max(100),
  speed: z.number().finite().min(0.25).max(4),
  shuffle: z.boolean(),
  repeatMode: z.enum(["off", "all", "one"]),
  uiLanguage: z.enum(["en", "ur", "ar"]),
  equalizer: z.array(z.number().finite().min(-24).max(24)).length(5).optional(),
  equalizerPreset: z.string().max(100).optional(),
  equalizerEnabled: z.boolean().optional(),
  audioEffects: z.object({ reverb: z.number().int().min(0).max(100), muffled: z.number().int().min(0).max(100), bass: z.number().int().min(0).max(100) }).strict().optional(),
  audioEffectPreset: z.enum(["off", "slowed", "reverb", "muffled", "bass", "custom"]).optional(),
  visualizerQuality: z.enum(["efficient", "balanced", "high"]).optional(),
  visualizerFps: z.union([z.literal("auto"), z.literal(15), z.literal(30), z.literal(60), z.literal(75), z.literal(90), z.literal(120), z.literal(144), z.literal(200), z.literal(240), z.literal(360)]).optional(),
  viz: z.enum(["None", "Spectrum", "Mirror", "Waveform"]).optional(),
  zenMode: z.boolean().optional(), sidebarCollapsed: z.boolean().optional(),
  crossfade: z.object({ enabled: z.boolean(), seconds: z.number().finite().min(0).max(60) }).strict().optional(),
  quranTranslation: z.string().max(100).optional(), quranReciter: z.string().max(100).optional(),
  quranFontSize: z.number().finite().min(10).max(100).optional(), quranMemorise: z.boolean().optional(), tafsirSlug: z.string().max(100).nullable().optional(),
  prayerPlaceId: z.string().max(100).optional(), prayerMethod: z.string().max(100).optional(), prayerMadhab: z.string().max(100).optional(),
  prayerCustom: z.object({ latitude: z.number().finite().min(-90).max(90), longitude: z.number().finite().min(-180).max(180), label: z.string().max(100) }).strict().nullable().optional(),
  prayerAlerts: z.boolean().optional(), dhikrPresetId: z.string().max(100).optional(), dhikrTarget: z.number().int().min(1).max(1000000).optional(),
}).strict();

export const desktopSyncDataSchema = z.object({
  version: z.literal(1),
  tracks: z.array(track).max(5000),
  playlists: z.array(z.object({ id: uuid, name: text, ids: z.array(portableTrackId).max(5000) }).strict()).max(500),
  favorites: z.array(portableTrackId).max(5000),
  recentIds: z.array(portableTrackId).max(5000),
  insights: z.array(z.object({ id: portableTrackId, plays: z.number().int().min(0).max(100000000), seconds: z.number().finite().min(0).max(1000000000) }).strict()).max(5000),
  // Catalog download references only. Availability and files remain device-local.
  downloads: z.array(z.object({ onlineId: z.string().regex(/^[0-9a-f]{24}$/i), slug: z.string().regex(/^[a-z0-9-]+$/i).max(200) }).strict()).max(5000),
  settings,
}).strict().superRefine((data, context) => {
  const unique = (values: string[], path: string) => {
    if (new Set(values.map((value) => value.toLowerCase())).size !== values.length) context.addIssue({ code: "custom", path: [path], message: "Duplicate identifiers." });
  };
  unique(data.tracks.map((t) => t.id), "tracks");
  unique(data.playlists.map((p) => p.id), "playlists");
  unique(data.insights.map((entry) => entry.id), "insights");
  unique(data.downloads.map((entry) => entry.onlineId), "downloads");
  const known = new Set(data.tracks.map((t) => t.id.toLowerCase()));
  if ([...data.favorites, ...data.recentIds, ...data.insights.map((item) => item.id), ...data.playlists.flatMap((p) => p.ids)].some((id) => !known.has(id.toLowerCase()))) {
    context.addIssue({ code: "custom", message: "All track references must have metadata." });
  }
});

export const desktopSyncWriteSchema = z.object({
  expectedUserId: z.string().regex(/^[0-9a-f]{24}$/i),
  expectedRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1),
  data: desktopSyncDataSchema,
}).strict();
export type DesktopSyncData = z.infer<typeof desktopSyncDataSchema>;
