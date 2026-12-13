import React, { createContext, useCallback, useContext, useMemo } from 'react';
import type { ViewStyle } from 'react-native';
import {
  CastButton as NativeCastButton,
  MediaStreamType,
  useCastSession,
  useMediaStatus,
  useRemoteMediaClient,
  useStreamPosition,
} from 'react-native-google-cast';
import type { CastPlaybackValue } from './CastPlayback';

const CastPlaybackContext = createContext<CastPlaybackValue | null>(null);

export function CastPlaybackProvider({ children }: { children: React.ReactNode }) {
  const session = useCastSession();
  const client = useRemoteMediaClient();
  const mediaStatus = useMediaStatus();
  const streamPosition = useStreamPosition(1);
  const connected = Boolean(session && client);

  const loadMedia = useCallback<CastPlaybackValue['loadMedia']>(async (input) => {
    if (!client) throw new Error('Connect to a Cast device first.');
    const path = input.url.split('?')[0]?.toLowerCase() ?? '';
    const contentType = path.endsWith('.m4a') || path.endsWith('.mp4')
      ? 'audio/mp4'
      : path.endsWith('.ogg') || path.endsWith('.oga')
        ? 'audio/ogg'
        : path.endsWith('.wav')
          ? 'audio/wav'
          : 'audio/mpeg';
    await client.loadMedia({
      autoplay: input.autoplay ?? true,
      startTime: Math.max(0, input.startAtSec ?? 0),
      playbackRate: input.speed ?? 1,
      mediaInfo: {
        contentId: input.url,
        contentUrl: input.url,
        contentType,
        streamType: MediaStreamType.BUFFERED,
        streamDuration: input.durationSec,
        metadata: {
          type: 'musicTrack',
          title: input.title,
          artist: input.artist,
          albumTitle: 'IslamicLib Player',
          images: input.artworkUrl ? [{ url: input.artworkUrl }] : [],
        },
      },
    });
    if (typeof input.volume === 'number') {
      await client.setStreamVolume(Math.min(1, Math.max(0, input.volume))).catch(() => {});
    }
  }, [client]);

  const play = useCallback(async () => { if (client) await client.play(); }, [client]);
  const pause = useCallback(async () => { if (client) await client.pause(); }, [client]);
  const stop = useCallback(async () => { if (client) await client.stop(); }, [client]);
  const seek = useCallback(async (seconds: number, resume?: boolean) => {
    if (client) await client.seek({ position: Math.max(0, seconds), resumeState: resume ? 'play' : undefined });
  }, [client]);
  const setVolume = useCallback(async (volume: number) => {
    if (client) await client.setStreamVolume(Math.min(1, Math.max(0, volume)));
  }, [client]);
  const setSpeed = useCallback(async (speed: number) => {
    if (client) await client.setPlaybackRate(Math.min(2, Math.max(0.5, speed)));
  }, [client]);

  const value = useMemo<CastPlaybackValue>(() => ({
    connected,
    mediaState: mediaStatus?.playerState ?? null,
    streamPosition,
    loadMedia,
    play,
    pause,
    stop,
    seek,
    setVolume,
    setSpeed,
  }), [connected, mediaStatus?.playerState, streamPosition, loadMedia, play, pause, stop, seek, setVolume, setSpeed]);

  return <CastPlaybackContext.Provider value={value}>{children}</CastPlaybackContext.Provider>;
}

export function useCastPlayback(): CastPlaybackValue | null {
  return useContext(CastPlaybackContext);
}

export function CastButton({
  style,
  tintColor,
  accessibilityLabel = 'Cast audio to a Google Cast device',
}: {
  style?: ViewStyle;
  tintColor?: string;
  accessibilityLabel?: string;
}) {
  return <NativeCastButton style={style} tintColor={tintColor} accessibilityLabel={accessibilityLabel} />;
}
