import React from 'react';
import type { ViewStyle } from 'react-native';

export interface CastPlaybackValue {
  connected: boolean;
  mediaState: string | null;
  streamPosition: number | null;
  loadMedia: (input: {
    url: string;
    title: string;
    artist: string;
    artworkUrl?: string | null;
    durationSec?: number;
    startAtSec?: number;
    autoplay?: boolean;
    speed?: number;
    volume?: number;
  }) => Promise<void>;
  play: () => Promise<void>;
  pause: () => Promise<void>;
  stop: () => Promise<void>;
  seek: (seconds: number, resume?: boolean) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  setSpeed: (speed: number) => Promise<void>;
}

/** Android implementation is supplied by CastPlayback.android.tsx. */
export function CastPlaybackProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function useCastPlayback(): CastPlaybackValue | null {
  return null;
}

export function CastButton(_props: { style?: ViewStyle; tintColor?: string; accessibilityLabel?: string }) {
  return null;
}
