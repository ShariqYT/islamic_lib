import { invoke } from "@tauri-apps/api/core";
import { isNativeDesktop } from "./adapters";
import type { Track } from "../types";

/**
 * IslamicLib website API client for the desktop app.
 *
 * In the Tauri build every request goes through the Rust `http_request`
 * command (reqwest with a cookie jar), so the app can browse the catalog,
 * sign in with an IslamicLib account, sync the library and stream audio
 * without a WebView — and without CORS getting in the way. In the browser
 * preview the same calls use fetch with credentials, which works when the
 * page is served from the website origin itself.
 *
 * Write requests carry an `Origin` header equal to the catalog origin, which
 * is what the website's same-origin guard checks (a native client is not a
 * cross-site browser request; possession of the session cookie is the proof).
 */

export const DEFAULT_API_BASE = "https://islamiclib.vercel.app";

let baseUrl = DEFAULT_API_BASE;

/**
 * Persisted settings can be edited outside the app, so the API base is
 * validated on every load: plain https only (http is allowed solely for a
 * loopback dev server), no userinfo, no path, no query.
 */
export function normalizeBaseUrl(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) return DEFAULT_API_BASE;
  try {
    const url = new URL(trimmed);
    const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.username || url.password || url.search || url.hash) return DEFAULT_API_BASE;
    if (url.protocol !== "https:" && !(loopback && url.protocol === "http:")) return DEFAULT_API_BASE;
    if (url.pathname !== "/" && url.pathname !== "") return DEFAULT_API_BASE;
    return `${url.protocol}//${url.host}`;
  } catch {
    return DEFAULT_API_BASE;
  }
}

export function configureApiBase(value: string) {
  baseUrl = normalizeBaseUrl(value);
}
export function apiBase(): string {
  return baseUrl;
}
/** Hosts whose absolute URLs may be loaded into the player (artwork/audio). */
const TRUSTED_MEDIA_HOSTS = [
  "islamiclib.vercel.app",
  "www.islamiclib.vercel.app",
  "github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
];

/**
 * A media URL is only accepted from the catalog origin, the configured API
 * base, or a known asset host. Anything else (including `javascript:` and
 * protocol-relative tricks) is dropped rather than rendered.
 */
export function isTrustedMediaUrl(value: string): boolean {
  try {
    const url = new URL(value, baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    const baseHost = new URL(baseUrl).hostname;
    return url.hostname === baseHost || TRUSTED_MEDIA_HOSTS.includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** Resolve a site-relative path (`/api/...`) against the catalog base. */
export function absoluteUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("data:image/")) return path;
  if (/^https?:\/\//i.test(path)) return isTrustedMediaUrl(path) ? path : null;
  if (path.startsWith("//") || path.includes(":")) return null;
  return `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export function notify(message: string) {
  window.dispatchEvent(new CustomEvent("nasheed-toast", { detail: message }));
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type HttpResult = { status: number; body: string };

async function rawRequest(
  method: string,
  path: string,
  options: { body?: string; contentType?: string; absolute?: string; headers?: Record<string, string> } = {},
): Promise<HttpResult> {
  const url = options.absolute ?? `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const extraHeaders: Record<string, string> = { Origin: baseUrl, ...options.headers };
  if (isNativeDesktop) {
    return invoke<HttpResult>("http_request", {
      method,
      url,
      body: options.body ?? null,
      contentType: options.contentType ?? null,
      extraHeaders,
    });
  }
  const response = await fetch(url, {
    method,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...options.headers,
      ...(options.contentType ? { "Content-Type": options.contentType } : {}),
    },
    body: options.body,
  });
  return { status: response.status, body: await response.text() };
}

function parseBody<T>(result: HttpResult): T {
  try {
    return JSON.parse(result.body) as T;
  } catch {
    throw new ApiError(result.status, "The catalog returned an unexpected response.");
  }
}

function errorMessage(result: HttpResult, fallback: string): string {
  try {
    const parsed = JSON.parse(result.body) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    /* fall through */
  }
  return fallback;
}

export async function apiJson<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const result = await rawRequest(method, path, {
    body: body === undefined ? undefined : JSON.stringify(body),
    contentType: body === undefined ? undefined : "application/json",
  });
  if (result.status < 200 || result.status >= 300) {
    throw new ApiError(result.status, errorMessage(result, "The catalog request failed."));
  }
  return parseBody<T>(result);
}

// ---------------------------------------------------------------------------
// Authentication (website Auth.js credentials flow, driven natively)
// ---------------------------------------------------------------------------

async function fetchCsrfToken(): Promise<string> {
  const result = await rawRequest("GET", "/api/auth/csrf");
  if (result.status !== 200) throw new ApiError(result.status, "Could not reach the sign-in service.");
  const parsed = parseBody<{ csrfToken?: string }>(result);
  if (!parsed.csrfToken) throw new ApiError(500, "Sign-in service did not return a CSRF token.");
  return parsed.csrfToken;
}

/**
 * Signs in with email + password against the website and verifies the
 * session by calling an account-only endpoint. Throws ApiError with a
 * friendly message on failure (wrong credentials, unverified email, ...).
 *
 * Auth.js v5 answers POST /api/auth/callback/credentials with a 302 whose
 * Location carries the redirect and whose headers carry the new session
 * cookies. The desktop HTTP client follows redirects internally, so cookies
 * set on the 302 hop would never reach the cookie jar. The official
 * next-auth client solves this with an `X-Auth-Return-Redirect` header,
 * which makes Auth.js answer 200 JSON ({ url }) with the cookies on the
 * same response instead — we do the same. Both success (callbackUrl) and
 * failure (the sign-in page with ?error=…) come back as { url }.
 */
export async function signInWithPassword(email: string, password: string): Promise<void> {
  const csrfToken = await fetchCsrfToken();
  const form = new URLSearchParams({
    csrfToken,
    email: email.trim(),
    password,
    callbackUrl: "/",
  });
  const result = await rawRequest("POST", "/api/auth/callback/credentials", {
    body: form.toString(),
    contentType: "application/x-www-form-urlencoded",
    headers: { "X-Auth-Return-Redirect": "1" },
  });
  try {
    const parsed = JSON.parse(result.body) as { url?: string | null };
    // On failure Auth.js redirects to the sign-in page with ?error=… instead
    // of the callback URL. Treat that as a rejected sign-in.
    if (parsed?.url && /[?&]error(=|&|$)/.test(parsed.url)) {
      throw new ApiError(401, "Sign in failed. Check your email and password — the account must be email-verified.");
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    /* Non-JSON body: fall through to the verification call below. */
  }
  const verify = await rawRequest("GET", "/api/library/player-state");
  if (verify.status === 401 || verify.status === 403) {
    throw new ApiError(401, "Sign in failed. Check your email and password — the account must be email-verified.");
  }
  if (verify.status < 200 || verify.status >= 300) {
    throw new ApiError(verify.status, errorMessage(verify, "Signed in, but the account could not be verified."));
  }
}

export async function signOut(): Promise<void> {
  try {
    const csrfToken = await fetchCsrfToken();
    const form = new URLSearchParams({ csrfToken, callbackUrl: "/" });
    // Same as sign-in: ask Auth.js for a JSON answer so the session-clearing
    // cookies arrive on this response rather than on a followed 302.
    await rawRequest("POST", "/api/auth/signout", {
      body: form.toString(),
      contentType: "application/x-www-form-urlencoded",
      headers: { "X-Auth-Return-Redirect": "1" },
    });
  } catch {
    /* Local sign-out below still applies. */
  }
  if (isNativeDesktop) {
    await invoke("http_clear_cookies").catch(() => undefined);
  }
}

/** True when a stored session still works (used on launch to restore state). */
export async function hasValidSession(): Promise<boolean> {
  try {
    const result = await rawRequest("GET", "/api/library/player-state");
    return result.status >= 200 && result.status < 300;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export type ApiTrack = {
  id: string;
  slug: string;
  title: string;
  language?: string;
  recordingType?: string;
  transliteration?: string;
  durationSeconds: number;
  offlineAllowed?: boolean;
  downloadAllowed?: boolean;
  artworkUrl?: string | null;
  releaseDate?: string | null;
  albumTitle?: string;
  albumSlug?: string | null;
  albumId?: string | null;
  instrumentation?: string | null;
  moods?: string[];
  plays?: number;
  primaryArtist: { name: string; slug: string; id?: string };
  album?: { title: string; slug: string; id?: string } | null;
};

export type Paged<T> = { items: T[]; page: number; limit: number; total: number; pages: number };

const PALETTES = ["sand", "indigo", "olive", "rose", "blue", "amber", "plum", "teal"];

export function apiTrackToTrack(track: ApiTrack): Track {
  const album = track.album ?? (track.albumTitle ? { title: track.albumTitle, slug: track.albumSlug ?? "" } : null);
  let hash = 0;
  for (const ch of track.slug ?? track.id ?? track.title) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return {
    id: track.id,
    title: track.title,
    reciter: track.primaryArtist?.name ?? "Unknown artist",
    album: album?.title ?? "Single",
    duration: Math.max(0, Math.round(track.durationSeconds ?? 0)),
    palette: PALETTES[hash % PALETTES.length]!,
    mark: (track.title.trim().slice(0, 1) || "ن"),
    source: "online",
    onlineId: track.id,
    slug: track.slug,
    artistSlug: track.primaryArtist?.slug,
    artistId: track.primaryArtist?.id,
    albumSlug: album?.slug ?? null,
    albumId: album?.id ?? track.albumId ?? null,
    artworkUrl: absoluteUrl(track.artworkUrl ?? null),
    language: track.language,
    transliteration: track.transliteration,
    recordingType: track.recordingType,
    instrumentation: track.instrumentation ?? null,
    moods: track.moods ?? [],
    offlineAllowed: track.offlineAllowed === true,
    downloadAllowed: track.downloadAllowed === true,
    releaseDate: track.releaseDate ?? null,
    year: track.releaseDate ? Number(track.releaseDate.slice(0, 4)) || undefined : undefined,
    plays: track.plays,
  };
}

export type CatalogQuery = {
  q?: string;
  lyrics?: string;
  artist?: string;
  album?: string;
  language?: string;
  recordingType?: string;
  instrumentation?: string;
  mood?: string;
  sort?: "recent" | "title";
  page?: number;
  limit?: number;
};

export function searchCatalog(query: CatalogQuery): Promise<Paged<ApiTrack>> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return apiJson<Paged<ApiTrack>>("GET", `/api/catalog/tracks${qs ? `?${qs}` : ""}`);
}

export function getTrending(limit = 24): Promise<{ items: ApiTrack[] }> {
  return apiJson("GET", `/api/catalog/trending?limit=${limit}`);
}

export function getNewReleases(page = 1, limit = 24): Promise<Paged<{ id: string; title: string; slug: string; releaseDate: string; trackCount: number; artist: { name: string; slug: string } }>> {
  return apiJson("GET", `/api/catalog/new-releases?page=${page}&limit=${limit}`);
}

export function getAutoplay(afterTrackId: string, excludeIds: string[] = []): Promise<{ items: ApiTrack[] }> {
  const params = new URLSearchParams({ after: afterTrackId, limit: "5" });
  if (excludeIds.length) params.set("exclude", excludeIds.slice(0, 50).join(","));
  return apiJson("GET", `/api/catalog/autoplay?${params.toString()}`);
}

export type TrackLyrics = {
  language?: string;
  translationLanguage?: string;
  lines: { startMs: number; text: string; transliteration?: string; translation?: string }[];
  unsyncedText?: string;
  unsyncedTranslation?: string;
};

export type TrackDetail = Omit<ApiTrack, "albumTitle" | "albumSlug"> & {
  description?: string;
  credits?: string;
  lyrics: TrackLyrics | null;
};

export function getTrackDetail(slug: string): Promise<TrackDetail> {
  return apiJson("GET", `/api/catalog/tracks/${encodeURIComponent(slug)}`);
}

export function getTrackLyrics(slug: string): Promise<{ lyrics: TrackLyrics | null }> {
  return apiJson("GET", `/api/catalog/tracks/${encodeURIComponent(slug)}/lyrics`);
}

export function getMediaUrl(slug: string): Promise<{ audioUrl: string; expiresInSeconds: number }> {
  return apiJson("GET", `/api/catalog/tracks/${encodeURIComponent(slug)}/media`);
}

export function getOfflineMediaUrl(slug: string): Promise<{ audioUrl: string; expiresInSeconds: number }> {
  return apiJson("GET", `/api/catalog/tracks/${encodeURIComponent(slug)}/offline-media`);
}

export function getDownloadInfo(slug: string): Promise<{ url: string; filename: string }> {
  return apiJson("GET", `/api/catalog/tracks/${encodeURIComponent(slug)}/download?format=json`);
}

// ---------------------------------------------------------------------------
// Downloads (Rust-managed app-data folder; browser preview cannot save)
// ---------------------------------------------------------------------------

export type DownloadedFile = { filename: string; path: string; sizeBytes: number };

export async function downloadToDevice(url: string, filename: string): Promise<DownloadedFile> {
  if (!isNativeDesktop) {
    throw new ApiError(0, "Offline downloads need the installed desktop app (the browser preview cannot save files).");
  }
  return invoke<DownloadedFile>("download_file", { url, filename });
}

export async function listDownloadedFiles(): Promise<DownloadedFile[]> {
  if (!isNativeDesktop) return [];
  return invoke<DownloadedFile[]>("list_downloads");
}

export async function deleteDownloadedFile(path: string): Promise<void> {
  if (!isNativeDesktop) return;
  await invoke("delete_download", { path });
}

export async function revealDownloadedFile(path: string): Promise<void> {
  if (isNativeDesktop) await invoke("reveal_file", { path });
}

// ---------------------------------------------------------------------------
// Account library (signed in)
// ---------------------------------------------------------------------------

export function setServerFavorite(trackId: string, favorite: boolean): Promise<unknown> {
  return apiJson(favorite ? "POST" : "DELETE", "/api/library/favorites", { trackId });
}
export function listServerFavorites(page = 1, limit = 50): Promise<Paged<{ savedAt?: string; track: ApiTrack }>> {
  return apiJson("GET", `/api/library/favorites?page=${page}&limit=${limit}`);
}
export function setArtistFollowed(artistId: string, followed: boolean): Promise<unknown> {
  return apiJson(followed ? "POST" : "DELETE", "/api/library/follows", { artistId });
}
export function listFollowedArtists(page = 1, limit = 50): Promise<Paged<{ followedAt?: string; artist: { id: string; name: string; slug: string } }>> {
  return apiJson("GET", `/api/library/follows?page=${page}&limit=${limit}`);
}
export function setAlbumSaved(albumId: string, saved: boolean): Promise<unknown> {
  return apiJson(saved ? "POST" : "DELETE", "/api/library/albums", { albumId });
}
export function listSavedAlbums(page = 1, limit = 50): Promise<Paged<{ savedAt?: string; album: { id: string; title: string; slug: string; releaseDate?: string | null; artist?: { name: string; slug: string } } }>> {
  return apiJson("GET", `/api/library/albums?page=${page}&limit=${limit}`);
}

export type ServerPlaylistSummary = {
  id: string;
  title: string;
  description?: string;
  visibility: string;
  trackCount: number;
  updatedAt?: string;
};
export type ServerPlaylist = ServerPlaylistSummary & {
  tracks: { position: number; addedAt?: string; track: ApiTrack }[];
};

export function listServerPlaylists(page = 1, limit = 50): Promise<Paged<ServerPlaylistSummary>> {
  return apiJson("GET", `/api/library/playlists?page=${page}&limit=${limit}`);
}
export function createServerPlaylist(title: string, visibility: "PUBLIC" | "UNLISTED" | "PRIVATE" = "PRIVATE"): Promise<{ playlist: ServerPlaylistSummary }> {
  return apiJson("POST", "/api/library/playlists", { title, visibility });
}
export function getServerPlaylist(playlistId: string): Promise<{ playlist: ServerPlaylist }> {
  return apiJson("GET", `/api/library/playlists/${playlistId}`);
}
export function updateServerPlaylist(playlistId: string, patch: { title?: string; description?: string; visibility?: string }): Promise<{ playlist: ServerPlaylist }> {
  return apiJson("PATCH", `/api/library/playlists/${playlistId}`, patch);
}
export function deleteServerPlaylist(playlistId: string): Promise<unknown> {
  return apiJson("DELETE", `/api/library/playlists/${playlistId}`);
}
export function addTrackToServerPlaylist(playlistId: string, trackId: string): Promise<unknown> {
  return apiJson("POST", `/api/library/playlists/${playlistId}/tracks`, { trackId });
}
export function removeTrackFromServerPlaylist(playlistId: string, trackId: string): Promise<unknown> {
  return apiJson("DELETE", `/api/library/playlists/${playlistId}/tracks?trackId=${encodeURIComponent(trackId)}`);
}
export function reorderServerPlaylist(playlistId: string, trackIds: string[]): Promise<unknown> {
  return apiJson("PATCH", `/api/library/playlists/${playlistId}/tracks`, { trackIds });
}

export type PublicPlaylist = {
  id: string;
  title: string;
  description?: string;
  trackCount?: number;
  owner?: { name?: string };
  tracks?: { track: ApiTrack }[];
};
export function listPublicPlaylists(page = 1, limit = 24, q?: string): Promise<Paged<PublicPlaylist>> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (q) params.set("q", q);
  return apiJson("GET", `/api/catalog/public-playlists?${params.toString()}`);
}
export function getPublicPlaylist(playlistId: string): Promise<{ playlist: ServerPlaylist }> {
  return apiJson("GET", `/api/catalog/public-playlists/${playlistId}`);
}

export type HistoryItem = {
  _id?: string;
  playedAt?: string;
  secondsPlayed?: number;
  completed?: boolean;
  track: ApiTrack;
};
export function listHistory(page = 1, limit = 50, q?: string): Promise<Paged<HistoryItem>> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (q) params.set("q", q);
  return apiJson("GET", `/api/library/history?${params.toString()}`);
}
export function startHistorySession(trackId: string, sessionId: string): Promise<unknown> {
  return apiJson("POST", "/api/library/history", { trackId, sessionId });
}
export function updateHistorySession(sessionId: string, secondsPlayed: number, completed?: boolean): Promise<unknown> {
  return apiJson("PATCH", `/api/library/history/${sessionId}`, { secondsPlayed, completed });
}

export type PlayerState = {
  queue: ApiTrack[];
  currentIndex: number;
  positionSeconds: number;
  volume: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  updatedAt: number;
} | null;
export function getPlayerState(): Promise<{ userId: string; state: PlayerState }> {
  return apiJson("GET", "/api/library/player-state");
}
export function savePlayerState(input: {
  trackIds: string[];
  currentIndex: number;
  positionSeconds: number;
  volume: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
}): Promise<unknown> {
  return apiJson("PUT", "/api/library/player-state", input);
}

export type AppNotification = {
  _id: string;
  kind: string;
  title: string;
  body: string;
  actionPath?: string;
  readAt: string | null;
  createdAt: string;
};
export function listNotifications(page = 1, limit = 25): Promise<Paged<AppNotification> & { all: number; unread: number }> {
  return apiJson("GET", `/api/notifications?page=${page}&limit=${limit}`);
}
export function markNotificationsRead(notificationId?: string): Promise<unknown> {
  return apiJson("PATCH", "/api/notifications", notificationId ? { notificationId } : { all: true });
}

// ---------------------------------------------------------------------------
// Reminders (account-synced)
// ---------------------------------------------------------------------------

export type ServerReminder = {
  id: string;
  title: string;
  kind: string;
  time: string;
  days: number[];
  timeZone: string;
  note: string | null;
  enabled: boolean;
  updatedAt: string | null;
};
export function listServerReminders(): Promise<{ items: ServerReminder[] }> {
  return apiJson("GET", "/api/reminders");
}
export function createServerReminder(input: { title: string; kind: string; time: string; days: number[]; timeZone: string; note?: string; enabled: boolean }): Promise<{ item: ServerReminder }> {
  return apiJson("POST", "/api/reminders", input);
}
export function updateServerReminder(id: string, patch: Partial<{ title: string; kind: string; time: string; days: number[]; timeZone: string; note: string; enabled: boolean }>): Promise<unknown> {
  return apiJson("PATCH", `/api/reminders/${id}`, patch);
}
export function deleteServerReminder(id: string): Promise<unknown> {
  return apiJson("DELETE", `/api/reminders/${id}`);
}

// ---------------------------------------------------------------------------
// Account settings
// ---------------------------------------------------------------------------

export function updateProfileName(name: string): Promise<{ name: string }> {
  return apiJson("PATCH", "/api/account/profile", { name });
}
export function changeAccountPassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
  return apiJson("POST", "/api/account/password", { currentPassword, newPassword });
}
export function revokeAllSessions(): Promise<unknown> {
  return apiJson("POST", "/api/account/sessions/revoke", {});
}
export function getEmailPreferences(): Promise<{ weeklyDigest: boolean }> {
  return apiJson("GET", "/api/account/email-preferences");
}
export function setWeeklyDigest(weeklyDigest: boolean): Promise<unknown> {
  return apiJson("PATCH", "/api/account/email-preferences", { weeklyDigest });
}
export function deleteAccount(currentPassword: string): Promise<unknown> {
  return apiJson("DELETE", "/api/account/delete", { currentPassword, confirmation: "DELETE" });
}

// ---------------------------------------------------------------------------
// Feedback & copyright reports (public forms)
// ---------------------------------------------------------------------------

export function sendFeedback(input: {
  kind: string;
  target: { type: string; ref: string; label: string };
  message: string;
  suggestion?: string;
  email?: string;
  pageUrl?: string;
}): Promise<unknown> {
  return apiJson("POST", "/api/feedback", input);
}

export function sendCopyrightReport(input: {
  trackId?: string;
  claimantName: string;
  claimantEmail: string;
  workDescription: string;
  claimOfAuthority: true;
  evidence?: { filename: string; contentType: string; sizeBytes: number };
}): Promise<unknown> {
  return apiJson("POST", "/api/copyright/reports", input);
}

// ---------------------------------------------------------------------------
// Creator studio: profile, submissions & uploads
// ---------------------------------------------------------------------------

export type CreatorOverview = {
  profile: {
    id: string;
    displayName: string;
    biography: string;
    websiteUrl: string;
    socialLinks: string[];
    support: { message?: string; links: { provider: string; url: string }[]; upiId?: string } | null;
    status: string;
    verifiedAt: string | null;
    updatedAt: string;
  } | null;
  submissions: Record<string, number>;
  releases: { id: string; title: string; slug: string; language: string; status: string; releaseDate: string | null; durationSeconds: number }[];
  analytics: { allTimePlays: number; last30DaysPlays: number; publishedReleases: number };
};
export function getCreatorOverview(): Promise<CreatorOverview> {
  return apiJson("GET", "/api/creator/profile");
}
export function saveCreatorProfile(input: unknown): Promise<CreatorOverview> {
  return apiJson("POST", "/api/creator/profile", input);
}

export type MySubmission = {
  _id: string;
  title: string;
  artistName: string;
  albumTitle?: string;
  language: string;
  status: string;
  reviewNote?: string;
  createdAt: string;
  publishedTrack?: { slug: string; status: string } | null;
};
export function listMySubmissions(page = 1, limit = 25): Promise<Paged<MySubmission>> {
  return apiJson("GET", `/api/submissions?page=${page}&limit=${limit}`);
}
export function startSubmission(input: unknown): Promise<{ submissionId: string; uploadUrl: string; artworkUploadUrl?: string; expiresInSeconds: number }> {
  return apiJson("POST", "/api/submissions", input);
}
export function completeSubmission(submissionId: string): Promise<unknown> {
  return apiJson("POST", `/api/submissions/${submissionId}/complete`, {});
}
export function cancelSubmission(submissionId: string): Promise<unknown> {
  return apiJson("DELETE", `/api/submissions/${submissionId}`, {});
}

export type PickedFile = { path: string; name: string; sizeBytes: number };

export async function pickFile(kind: "audio" | "artwork"): Promise<PickedFile | null> {
  if (!isNativeDesktop) return null;
  return invoke<PickedFile | null>("pick_file", { kind });
}

/** Uploads a picked file's bytes to a presigned R2 URL. */
export async function uploadPickedFile(url: string, file: PickedFile, contentType: string): Promise<void> {
  if (isNativeDesktop) {
    await invoke("upload_file", { url, path: file.path, contentType });
    return;
  }
  throw new ApiError(0, "Uploads need the installed desktop app.");
}

// ---------------------------------------------------------------------------
// Hisn al-Muslim (website proxy to the public hisnmuslim.com API)
// ---------------------------------------------------------------------------

export type HisnEntry = {
  ID: number;
  ARABIC_TEXT: string;
  LANGUAGE_ARABIC_TRANSLATED_TEXT?: string;
  TRANSLATED_TEXT?: string;
  REPEAT: number;
  AUDIO?: string;
};
export function getHisnChapter(id: number): Promise<{ entries: HisnEntry[] }> {
  return apiJson("GET", `/api/worship/hisn/${id}`);
}

/** Mirrors the website's safeHisnAudio allow-list. */
export function safeHisnAudio(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.hostname === "www.hisnmuslim.com" || url.hostname === "hisnmuslim.com") &&
      /^\/audio\/ar\/[\w.-]+\.mp3$/.test(url.pathname)
      ? `https://www.hisnmuslim.com${url.pathname}`
      : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Profile photo (avatar) + browser-file uploads + OS notifications
// ---------------------------------------------------------------------------

export function prepareAvatarUpload(contentType: string, sizeBytes: number): Promise<{ uploadUrl: string; objectKey: string; expiresInSeconds: number }> {
  return apiJson("POST", "/api/account/avatar", { action: "prepare", contentType, sizeBytes });
}

export function completeAvatarUpload(objectKey: string, contentType: string, sizeBytes: number): Promise<{ avatarUrl: string | null }> {
  return apiJson("POST", "/api/account/avatar", { action: "complete", objectKey, contentType, sizeBytes });
}

/** PUTs a browser File (from an <input type="file">) to a presigned URL. */
export async function uploadBrowserFile(url: string, file: File): Promise<void> {
  const response = await fetch(url, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
  if (!response.ok) throw new ApiError(response.status, `Upload failed (${response.status}).`);
}

/** Shows an OS-level notification in the Tauri build; falls back to a toast. */
export async function nativeNotify(title: string, body: string): Promise<void> {
  if (isNativeDesktop) {
    try {
      const { isPermissionGranted, requestPermission, sendNotification } = await import("@tauri-apps/plugin-notification");
      let granted = await isPermissionGranted();
      if (!granted) granted = (await requestPermission()) === "granted";
      if (granted) {
        sendNotification({ title, body });
        return;
      }
    } catch {
      /* fall through to the in-app toast */
    }
  }
  notify(`${title} — ${body}`);
}
