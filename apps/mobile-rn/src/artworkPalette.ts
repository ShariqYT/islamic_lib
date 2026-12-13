import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { getLocalArtwork } from './localArtwork';
import type { PlayerTrack } from './player/PlayerContext';

interface PaletteModule {
  extractArtworkAccent(source: string): Promise<string | null>;
}

const nativePalette = Platform.OS === 'android'
  ? requireOptionalNativeModule<PaletteModule>('AudioFx')
  : null;
const accentCache = new Map<string, Promise<string | null>>();

export async function getPlayerArtwork(track: PlayerTrack): Promise<string | null> {
  if (track.artworkUrl) return track.artworkUrl;
  if (track.source.type !== 'local') return null;
  return getLocalArtwork(track.source.uri);
}

export function getArtworkAccent(uri: string): Promise<string | null> {
  if (!nativePalette) return Promise.resolve(null);
  const cached = accentCache.get(uri);
  if (cached) return cached;
  const request = Promise.resolve()
    .then(() => nativePalette.extractArtworkAccent(uri))
    .then((color) => color && /^#[0-9a-f]{6}$/i.test(color) ? color : null)
    .catch(() => null);
  accentCache.set(uri, request);
  if (accentCache.size > 192) accentCache.delete(accentCache.keys().next().value!);
  return request;
}
