"use client";

import { createContext, useContext, type RefObject } from "react";
import type { PlayerTrack, RepeatMode } from "@/lib/player/types";
import type { SleepTimerMode } from "@/lib/player/sleep-timer";
import type { EqualizerState } from "@/app/player/use-equalizer";
import type { RemotePlaybackState } from "@/app/player/use-remote-playback";

export type PlayerPanel = "lyrics" | "queue" | "about";

/** Everything the player surfaces (mini bar, now-playing sheet, side drawer) need from the audio engine. */
export type PlayerUi = {
  current: PlayerTrack;
  queue: PlayerTrack[];
  currentIndex: number;
  playing: boolean;
  loading: boolean;
  buffering: boolean;
  error: string;
  position: number;
  audioRef: RefObject<HTMLAudioElement | null>;
  audioKey: string;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  sleepTimerMode: SleepTimerMode;
  sleepTimerEndsAt: number | null;
  lyricsPosition: number;
  artworkHue: number;
  equalizer: EqualizerState;
  canUseLibrary: boolean;
  toggle: () => void;
  previous: () => void;
  next: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setSleepTimer: (mode: SleepTimerMode) => void;
  retry: () => void;
  playIndex: (index: number) => void;
  removeIndex: (index: number) => void;
  moveItem: (from: number, to: number) => void;
  playNext: (index: number) => void;
  clearQueue: () => void;
  autoplay: boolean;
  setAutoplay: (autoplay: boolean) => void;
  cast: RemotePlaybackState;
  sheetOpen: boolean;
  openSheet: (panel?: PlayerPanel | null) => void;
  closeSheet: () => void;
  drawer: PlayerPanel | null;
  openDrawer: (panel: PlayerPanel) => void;
  closeDrawer: () => void;
};

export const PlayerUiContext = createContext<PlayerUi | null>(null);

export function usePlayerUi() {
  const value = useContext(PlayerUiContext);
  if (!value) throw new Error("usePlayerUi must be used inside the player shell.");
  return value;
}

export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = String(whole % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

export function formatTotalDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hr ${minutes % 60} min`;
}

/** Stable hue (0–359) derived from a title, used for generated artwork-style gradients. */
export function hueFor(text: string) {
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) hash = (hash * 31 + text.charCodeAt(index)) | 0;
  return Math.abs(hash) % 360;
}
