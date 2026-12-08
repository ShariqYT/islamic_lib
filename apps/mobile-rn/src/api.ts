/**
 * IslamicLib API client — TypeScript port of the Kotlin `ApiClient`.
 * Same backend (https://islamiclib.vercel.app), same NextAuth credentials
 * sign-in flow, same persisted cookie jar (name=value; name2=value2).
 * Cookies never leave AsyncStorage; nothing is sent anywhere else.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const BASE = 'https://islamiclib.vercel.app';

/**
 * The client only ever talks to the IslamicLib backend. Absolute URLs are
 * accepted from an allow-list so a tampered catalog payload can never point
 * playback at an arbitrary host (SSRF/injection guard).
 */
const TRUSTED_HOSTS = ['islamiclib.vercel.app', 'www.islamiclib.vercel.app'];

export function isTrustedUrl(value: string): boolean {
  try {
    const url = new URL(value, BASE);
    return (url.protocol === 'https:' || url.protocol === 'http:') && TRUSTED_HOSTS.includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function resolveApiPath(path: string): string {
  if (!path.startsWith('http')) return BASE + path;
  // Absolute paths are allowed only on the catalog origin (signed media links).
  if (!isTrustedUrl(path)) throw new ApiException(400, 'Blocked a request to an untrusted host.');
  return path;
}
const USER_AGENT = 'IslamicLibRN/1.0 (React Native; IslamicLib Player)';
const COOKIE_KEY = 'fl.cookies';

export class ApiException extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface OnlineTrack {
  id: string;
  slug: string;
  title: string;
  artist: string;
  artistSlug?: string;
  durationSeconds: number;
  artworkUrl: string | null;
  offlineAllowed?: boolean;
  downloadAllowed: boolean;
  recordingType?: string;
  language?: string;
  albumTitle?: string | null;
  album?: string | null;
}
export interface OnlinePage {
  items: OnlineTrack[];
  page: number;
  pages: number;
  total: number;
}

// ---------------------------------------------------------------- cookies

async function cookieHeader(): Promise<string | null> {
  const stored = await AsyncStorage.getItem(COOKIE_KEY);
  return stored && stored.trim() ? stored.trim() : null;
}

async function mergeCookies(setCookies: string[]): Promise<void> {
  if (setCookies.length === 0) return;
  const jar = new Map<string, string>();
  const stored = (await AsyncStorage.getItem(COOKIE_KEY)) ?? '';
  for (const pair of stored.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const name = pair.slice(0, idx).trim();
      if (name) jar.set(name, pair.slice(idx + 1).trim());
    }
  }
  for (const raw of setCookies) {
    const first = raw.split(';')[0]?.trim();
    if (!first) continue;
    const idx = first.indexOf('=');
    if (idx > 0) {
      const name = first.slice(0, idx).trim();
      if (name) jar.set(name, first.slice(idx + 1).trim());
    }
  }
  await AsyncStorage.setItem(
    COOKIE_KEY,
    [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; '),
  );
}

function setCookiesFrom(headers: Headers): string[] {
  // Expo/RN >= 0.74 expose Headers.getSetCookie(); fall back to get('set-cookie').
  const anyHeaders = headers as unknown as { getSetCookie?: () => string[] };
  try {
    const list = anyHeaders.getSetCookie?.();
    if (list && list.length) return list;
  } catch {
    /* fall through */
  }
  const raw = headers.get('set-cookie');
  if (!raw) return [];
  // Split combined "a=1; Expires=…, b=2; Expires=…" on commas that start a new cookie.
  return raw.split(/,(?=[^;,\s]+=[^;,\s]+)/).map((s) => s.trim());
}

export async function clearCookies(): Promise<void> {
  await AsyncStorage.removeItem(COOKIE_KEY);
}

// ---------------------------------------------------------------- request

export interface RawResponse {
  status: number;
  text: string;
}

export async function rawRequest(
  method: string,
  path: string,
  opts: { body?: string; contentType?: string; headers?: Record<string, string> } = {},
): Promise<RawResponse> {
  const url = resolveApiPath(path);
  const headers: Record<string, string> = {
    'User-Agent': USER_AGENT,
    Origin: BASE,
    ...(opts.headers ?? {}),
  };
  const jar = await cookieHeader();
  if (jar) headers['Cookie'] = jar;
  if (opts.contentType) headers['Content-Type'] = opts.contentType;

  const res = await fetch(url, {
    method,
    headers,
    body: opts.body,
    redirect: 'follow',
  });
  await mergeCookies(setCookiesFrom(res.headers));
  const text = await res.text();
  return { status: res.status, text };
}

function errorMessage(body: string, fallback: string): string {
  try {
    const parsed = JSON.parse(body);
    const msg = typeof parsed?.error === 'string' ? parsed.error.trim() : '';
    return msg || fallback;
  } catch {
    return fallback;
  }
}

async function apiJsonObject(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const { status, text } = await rawRequest(method, path, {
    body: body === undefined ? undefined : JSON.stringify(body),
    contentType: body === undefined ? undefined : 'application/json',
  });
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON body */
  }
  if (status >= 400) throw new ApiException(status, errorMessage(text, `Request failed (${status}).`));
  return { status, json };
}

function parseTrack(item: any): OnlineTrack | null {
  if (!item) return null;
  const slug = String(item?.slug ?? '');
  if (!slug) return null;
  const primaryArtist = item?.primaryArtist ?? {};
  const albumTitle = item?.album?.title ?? (typeof item?.albumTitle === 'string' ? item.albumTitle : null);
  return {
    id: String(item?.id ?? ''),
    slug,
    title: String(item?.title ?? 'Untitled'),
    artist: String(primaryArtist?.name ?? 'Unknown artist'),
    artistSlug: String(primaryArtist?.slug ?? ''),
    durationSeconds: Number(item?.durationSeconds ?? 0),
    artworkUrl: typeof item?.artworkUrl === 'string' && item.artworkUrl.trim() && item.artworkUrl !== 'null' ? item.artworkUrl : null,
    offlineAllowed: Boolean(item?.offlineAllowed),
    downloadAllowed: Boolean(item?.downloadAllowed),
    recordingType: String(item?.recordingType ?? ''),
    language: String(item?.language ?? ''),
    albumTitle: albumTitle ? String(albumTitle) : null,
  };
}

function parsePage(text: string): OnlinePage {
  let obj: any = {};
  try {
    obj = JSON.parse(text);
  } catch {
    /* leave empty page */
  }
  const items = Array.isArray(obj?.items) ? obj.items : [];
  const tracks = items.map(parseTrack).filter((t: OnlineTrack | null): t is OnlineTrack => !!t);
  return {
    items: tracks,
    page: Number(obj?.page ?? 1),
    pages: Number(obj?.pages ?? 1),
    total: Number(obj?.total ?? tracks.length),
  };
}

// ------------------------------------------------- history & playback sync
// Same endpoints the desktop app uses — the website sees listening history
// and a synced player state for the signed-in account.

export async function startHistorySession(trackId: string, sessionId: string): Promise<void> {
  await apiJsonObject('POST', '/api/library/history', { trackId, sessionId });
}

export async function updateHistorySession(
  sessionId: string,
  secondsPlayed: number,
  completed?: boolean,
): Promise<void> {
  await apiJsonObject('PATCH', `/api/library/history/${encodeURIComponent(sessionId)}`, {
    secondsPlayed: Math.min(Math.max(0, Math.floor(secondsPlayed)), 7200),
    completed,
  });
}

export interface PlayerStatePayload {
  trackIds: string[];
  currentIndex: number;
  positionSeconds: number;
  /** 0–1 */
  volume: number;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
}

export async function savePlayerState(input: PlayerStatePayload): Promise<void> {
  await apiJsonObject('PUT', '/api/library/player-state', input);
}

export interface RemotePlayerStateTrack {
  id: string;
  slug: string;
  title: string;
  primaryArtist: { name: string; slug?: string };
  durationSeconds: number;
  recordingType?: string;
  language?: string;
  artworkUrl?: string | null;
}

export interface RemotePlayerState {
  queue: RemotePlayerStateTrack[];
  currentIndex: number;
  positionSeconds: number;
  volume: number;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
}

export async function getPlayerState(): Promise<RemotePlayerState | null> {
  const { json } = await apiJsonObject('GET', '/api/library/player-state');
  const state = (json as any)?.state;
  if (!state || !Array.isArray(state.queue)) return null;
  return state as RemotePlayerState;
}

/** Similar-recordings continuation when the catalog queue ends. */
export async function getAutoplay(afterId: string, excludeIds: string[] = []): Promise<OnlineTrack[]> {
  let params = `after=${encodeURIComponent(afterId)}&limit=5`;
  if (excludeIds.length) params += `&exclude=${excludeIds.slice(0, 50).map(encodeURIComponent).join(',')}`;
  const { json } = await apiJsonObject('GET', `/api/catalog/autoplay?${params}`);
  const items = Array.isArray(json?.items) ? json.items : [];
  return items.map(parseTrack).filter((t: OnlineTrack | null): t is OnlineTrack => !!t);
}

// ---------------------------------------------------------------- lyrics

export interface LyricsLine {
  startMs: number;
  text: string;
  transliteration?: string;
  translation?: string;
}

export interface TrackLyrics {
  language?: string;
  translationLanguage?: string;
  lines: LyricsLine[];
  unsyncedText?: string;
  unsyncedTranslation?: string;
}

/** Public catalog lyrics — plain or timed (LRC-style startMs). */
export async function getTrackLyrics(slug: string): Promise<TrackLyrics | null> {
  const { status, text } = await rawRequest('GET', `/api/catalog/tracks/${encodeURIComponent(slug)}/lyrics`);
  if (status < 200 || status > 299) return null;
  try {
    const l = JSON.parse(text)?.lyrics;
    if (!l) return null;
    return {
      language: typeof l.language === 'string' ? l.language : undefined,
      translationLanguage: typeof l.translationLanguage === 'string' ? l.translationLanguage : undefined,
      lines: Array.isArray(l.lines)
        ? l.lines.map((line: any) => ({
            startMs: Number(line?.startMs ?? 0) || 0,
            text: String(line?.text ?? ''),
            transliteration: typeof line?.transliteration === 'string' ? line.transliteration : undefined,
            translation: typeof line?.translation === 'string' ? line.translation : undefined,
          }))
        : [],
      unsyncedText: typeof l.unsyncedText === 'string' ? l.unsyncedText : undefined,
      unsyncedTranslation: typeof l.unsyncedTranslation === 'string' ? l.unsyncedTranslation : undefined,
    };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------- auth

const SIGN_IN_ERROR =
  'Sign in failed. Check your email and password — the account must be email-verified.';

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const csrf = await rawRequest('GET', '/api/auth/csrf');
  if (csrf.status !== 200) throw new ApiException(csrf.status, 'Could not reach the sign-in service.');
  let csrfToken = '';
  try {
    csrfToken = String(JSON.parse(csrf.text)?.csrfToken ?? '');
  } catch {
    /* handled below */
  }
  if (!csrfToken) throw new ApiException(500, 'Sign-in service did not return a CSRF token.');

  const form =
    'csrfToken=' + encodeURIComponent(csrfToken) +
    '&email=' + encodeURIComponent(email.trim()) +
    '&password=' + encodeURIComponent(password) +
    '&callbackUrl=' + encodeURIComponent('/');
  const callback = await rawRequest('POST', '/api/auth/callback/credentials', {
    body: form,
    contentType: 'application/x-www-form-urlencoded',
    headers: { 'X-Auth-Return-Redirect': '1', Accept: 'application/json' },
  });
  if (callback.status >= 400) throw new ApiException(callback.status, SIGN_IN_ERROR);
  try {
    const parsed = JSON.parse(callback.text);
    if (typeof parsed?.url === 'string' && /[?&]error(=|&|$)/.test(parsed.url)) {
      throw new ApiException(401, SIGN_IN_ERROR);
    }
    if (typeof parsed?.error === 'string' && parsed.error && parsed.error !== 'null') {
      throw new ApiException(401, SIGN_IN_ERROR);
    }
  } catch (e) {
    if (e instanceof ApiException) throw e;
  }
  const verify = await rawRequest('GET', '/api/library/player-state');
  if (verify.status === 401 || verify.status === 403) throw new ApiException(401, SIGN_IN_ERROR);
  if (verify.status < 200 || verify.status > 299) {
    throw new ApiException(verify.status, errorMessage(verify.text, 'Signed in, but the account could not be verified.'));
  }
}

export async function signOut(): Promise<void> {
  try {
    const csrf = await rawRequest('GET', '/api/auth/csrf');
    if (csrf.status === 200) {
      const csrfToken = String(JSON.parse(csrf.text)?.csrfToken ?? '');
      const form =
        'csrfToken=' + encodeURIComponent(csrfToken) + '&callbackUrl=%2F';
      await rawRequest('POST', '/api/auth/signout', {
        body: form,
        contentType: 'application/x-www-form-urlencoded',
        headers: { 'X-Auth-Return-Redirect': '1', Accept: 'application/json' },
      });
    }
  } catch {
    /* best effort */
  }
  await clearCookies();
}

export async function hasValidSession(): Promise<boolean> {
  try {
    const { status } = await rawRequest('GET', '/api/library/player-state');
    return status >= 200 && status <= 299;
  } catch {
    return false;
  }
}

export async function updateProfileName(name: string): Promise<void> {
  await apiJsonObject('PATCH', '/api/account/profile', { name });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiJsonObject('POST', '/api/account/password', { currentPassword, newPassword });
}

export async function setWeeklyDigest(enabled: boolean): Promise<void> {
  await apiJsonObject('PATCH', '/api/account/email-preferences', { weeklyDigest: enabled });
}

export async function getEmailPreferences(): Promise<boolean> {
  const { json } = await apiJsonObject('GET', '/api/account/email-preferences');
  return Boolean(json?.weeklyDigest);
}

export interface SessionProfile {
  name: string | null;
  email: string | null;
  image: string | null;
  role: string | null;
}

/** NextAuth session endpoint — the only public read of the account identity. */
export async function getSessionProfile(): Promise<SessionProfile | null> {
  const { status, text } = await rawRequest('GET', '/api/auth/session');
  if (status < 200 || status > 299) return null;
  try {
    const json = JSON.parse(text);
    const user = json?.user;
    if (!user) return null;
    return {
      name: typeof user.name === 'string' ? user.name : null,
      email: typeof user.email === 'string' ? user.email : null,
      image: typeof user.image === 'string' ? user.image : null,
      role: typeof user.role === 'string' ? user.role : null,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- feedback

export type FeedbackKind = 'SITE' | 'OTHER';

/** Public "report a problem" endpoint — same one the desktop app uses. */
export async function submitFeedback(input: {
  kind: FeedbackKind;
  page: string;
  label: string;
  message: string;
  email?: string;
  diagnostics: string;
}): Promise<void> {
  const body = {
    kind: input.kind,
    target: { type: 'page', ref: input.page, label: input.label },
    message: `${input.message.trim()}\n\n---\n${input.diagnostics}`,
    email: input.email?.trim() || undefined,
    pageUrl: `https://islamiclib.vercel.app${input.page}`,
  };
  const { status, text } = await rawRequest('POST', '/api/feedback', {
    body: JSON.stringify(body),
    contentType: 'application/json',
  });
  if (status < 200 || status > 299) {
    throw new ApiException(status, errorMessage(text, 'Could not send your report.'));
  }
}

// ---------------------------------------------------------------- catalog

export async function searchCatalog(query: string, page = 1, limit = 24, sort = 'recent'): Promise<OnlinePage> {
  const { status, text } = await rawRequest(
    'GET',
    `/api/catalog/tracks?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}&sort=${encodeURIComponent(sort)}`,
  );
  if (status < 200 || status > 299) throw new ApiException(status, errorMessage(text, 'The catalog request failed.'));
  return parsePage(text);
}

export async function getTrending(limit = 24): Promise<OnlinePage> {
  const { status, text } = await rawRequest('GET', `/api/catalog/trending?limit=${limit}`);
  if (status >= 200 && status <= 299) return parsePage(text);
  // The production deployment does not serve /api/catalog/trending yet —
  // degrade to the newest catalog entries so the screen never dead-ends.
  if (status === 404 || status === 405) {
    const fallback = await rawRequest('GET', `/api/catalog/tracks?page=1&limit=${limit}&sort=recent`);
    if (fallback.status >= 200 && fallback.status <= 299) return parsePage(fallback.text);
  }
  throw new ApiException(status, errorMessage(text, 'The catalog request failed.'));
}

/**
 * The full published catalogue, newest first.
 *
 * `/api/catalog/trending` ranks by play history, so a young catalogue with two
 * listened recordings returns exactly two rows. The Browse screen used that single
 * response for both its "Trending Now" shelf and its "All Recordings" list, which
 * made the library look like it only had two tracks. This is the complete list.
 */
export async function getAllTracks(page = 1, limit = 50, sort = 'recent'): Promise<OnlinePage> {
  const { status, text } = await rawRequest(
    'GET',
    `/api/catalog/tracks?page=${page}&limit=${limit}&sort=${encodeURIComponent(sort)}`,
  );
  if (status >= 200 && status <= 299) return parsePage(text);
  throw new ApiException(status, errorMessage(text, 'The catalog request failed.'));
}

export async function getMediaUrl(slug: string): Promise<{ url: string; expiresInSeconds: number }> {
  const { json } = await apiJsonObject('GET', `/api/catalog/tracks/${encodeURIComponent(slug)}/media`);
  const url = String(json?.audioUrl ?? '');
  if (!url) throw new ApiException(500, 'The server did not return a playback URL.');
  return { url, expiresInSeconds: Number(json?.expiresInSeconds ?? 3600) };
}

export async function getDownloadInfo(slug: string): Promise<{ url: string; filename: string }> {
  const { json } = await apiJsonObject('GET', `/api/catalog/tracks/${encodeURIComponent(slug)}/download?format=json`);
  const url = String(json?.url ?? '');
  if (!url) throw new ApiException(500, 'The server did not return a download URL.');
  const filename = String(json?.filename ?? '').trim() || `${slug}.mp3`;
  return { url, filename };
}

export function artworkUrl(track: OnlineTrack): string | null {
  if (!track.artworkUrl) return null;
  if (!track.artworkUrl.startsWith('http')) return BASE + track.artworkUrl;
  return isTrustedUrl(track.artworkUrl) ? track.artworkUrl : null;
}

// ------------------------------------------------------------- favorites

export async function isFavorite(trackId: string): Promise<boolean> {
  try {
    const { status, text } = await rawRequest('GET', `/api/library/favorites?trackId=${encodeURIComponent(trackId)}`);
    return status >= 200 && status <= 299 && Boolean(JSON.parse(text)?.favorited);
  } catch {
    return false;
  }
}

export async function setFavorite(trackId: string, favorite: boolean): Promise<boolean> {
  try {
    const { status } = await rawRequest(favorite ? 'POST' : 'DELETE', '/api/library/favorites', {
      body: JSON.stringify({ trackId }),
      contentType: 'application/json',
    });
    return status >= 200 && status <= 299;
  } catch {
    return false;
  }
}

export async function unreadNotificationCount(): Promise<number> {
  try {
    const { status, text } = await rawRequest('GET', '/api/notifications?limit=1');
    if (status < 200 || status > 299) return -1;
    return Number(JSON.parse(text)?.unread ?? 0);
  } catch {
    return -1;
  }
}

export interface CloudPlayerState {
  tracks: OnlineTrack[];
  currentIndex: number;
  positionSeconds: number;
  volume?: number;
  shuffle?: boolean;
  repeat?: 'off' | 'all' | 'one';
}

export async function getCloudPlayerState(): Promise<CloudPlayerState | null> {
  try {
    const { status, text } = await rawRequest('GET', '/api/library/player-state');
    if (status < 200 || status > 299) return null;
    const json = JSON.parse(text);
    const st = json?.state;
    const rawTracks = st?.queue ?? st?.tracks;
    if (!st || !Array.isArray(rawTracks)) return null;
    return {
      tracks: rawTracks.map(parseTrack).filter((t: OnlineTrack | null): t is OnlineTrack => t !== null),
      currentIndex: Number(st.currentIndex ?? 0),
      positionSeconds: Number(st.positionSeconds ?? 0),
      volume: Number(st.volume ?? 1),
      shuffle: Boolean(st.shuffle),
      repeat: st.repeat === 'one' || st.repeat === 'all' ? st.repeat : 'off',
    };
  } catch {
    return null;
  }
}

export async function saveCloudPlayerState(payload: {
  trackIds: string[];
  currentIndex: number;
  positionSeconds: number;
  volume?: number;
  shuffle?: boolean;
  repeat?: 'off' | 'all' | 'one';
}): Promise<boolean> {
  try {
    const { status } = await rawRequest('PUT', '/api/library/player-state', {
      body: JSON.stringify(payload),
      contentType: 'application/json',
    });
    return status >= 200 && status <= 299;
  } catch {
    return false;
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  try {
    await rawRequest('PATCH', '/api/notifications', {
      body: JSON.stringify({ all: true }),
      contentType: 'application/json',
    });
  } catch {
    /* best effort */
  }
}

// ----------------------------------------------------------------- misc

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = bytes;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${v.toFixed(u === 0 ? 0 : 1)} ${units[u]}`;
}

export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'track.mp3';
}

export interface AccountNotification { id: string; title: string; body: string; readAt: string | null }
export async function listAccountNotifications(page: number): Promise<{ items: AccountNotification[]; page: number; pages: number; unread: number }> {
  const { json } = await apiJsonObject('GET', `/api/notifications?page=${page}&limit=25`);
  const items = Array.isArray(json.items) ? json.items : [];
  return { items: items.map((item: any) => ({ id: String(item._id), title: String(item.title ?? ''), body: String(item.body ?? ''), readAt: typeof item.readAt === 'string' ? item.readAt : null })), page: Number(json.page ?? 1), pages: Number(json.pages ?? 0), unread: Number(json.unread ?? 0) };
}
export async function markAccountNotificationsRead(): Promise<void> { await apiJsonObject('PATCH', '/api/notifications', { all: true }); }
export async function revokeAccountSessions(): Promise<void> { await apiJsonObject('POST', '/api/account/sessions/revoke', {}); }
export async function deleteOwnAccount(currentPassword: string): Promise<void> { await apiJsonObject('POST', '/api/account/delete', { currentPassword, confirmation: 'DELETE' }); }
