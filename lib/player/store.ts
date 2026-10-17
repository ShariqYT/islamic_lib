"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getNextQueueIndex, getPreviousQueueIndex, reorderItems } from "@/lib/player/queue";
import { getSleepTimerDeadline, type SleepTimerMode } from "@/lib/player/sleep-timer";
import type { PlayerTrack, RepeatMode } from "@/lib/player/types";
import { readMigratedLocalStorageItem, removeMigratedLocalStorageItem, writeMigratedLocalStorageItem } from "@/lib/storage/local-storage-migration";

interface PlayerState {
  queue: PlayerTrack[];
  currentIndex: number;
  positionSeconds: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  sleepTimerMode: SleepTimerMode;
  sleepTimerEndsAt: number | null;
  /** Continue with similar recordings when the queue runs out. */
  autoplay: boolean;
  playing: boolean;
  seekRequest: { trackId: string; seconds: number; requestId: number } | null;
  updatedAt: number;
  serverUpdatedAt: number;
  syncedUserId: string | null;
  playTrack: (track: PlayerTrack) => void;
  /** Plays the queue entry at `index` from the start (or resumes it when it is already current). */
  playIndex: (index: number) => void;
  /** Moves the queue entry at `index` so it plays right after the current recording. */
  moveToPlayNext: (index: number) => void;
  addToQueue: (track: PlayerTrack) => void;
  addNext: (track: PlayerTrack) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (from: number, to: number) => void;
  clearQueue: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  setPosition: (seconds: number) => void;
  setVolume: (volume: number) => void;
  setPlaying: (playing: boolean) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setSleepTimerMode: (mode: SleepTimerMode) => void;
  setAutoplay: (autoplay: boolean) => void;
  /** Appends autoplay picks after the last recording and starts the first of them. */
  continueWith: (tracks: PlayerTrack[]) => void;
  hydrateSyncedState: (input: {
    queue: PlayerTrack[];
    currentIndex: number;
    positionSeconds: number;
    volume: number;
    shuffle: boolean;
    repeat: RepeatMode;
    updatedAt: number;
    syncedUserId: string;
  }) => void;
  markServerSynced: (updatedAt: number) => void;
  /** Forgets the local queue and sync bookkeeping, for example after signing out. */
  resetPlayer: () => void;
  /** Claims a device queue for the signed-in account without replacing it (first sync after signing in). */
  adoptSyncedUser: (userId: string, serverUpdatedAt: number) => void;
  seekToTrack: (track: PlayerTrack, seconds: number) => void;
  consumeSeekRequest: (requestId: number) => void;
}

export const usePlayerStore = create<PlayerState>()(persist((set) => ({
  queue: [],
  currentIndex: 0,
  positionSeconds: 0,
  volume: 0.8,
  shuffle: false,
  repeat: "off",
  sleepTimerMode: "off",
  sleepTimerEndsAt: null,
  autoplay: true,
  playing: false,
  seekRequest: null,
  updatedAt: 0,
  serverUpdatedAt: 0,
  syncedUserId: null,
  playTrack: (track) => set((state) => {
    const existingIndex = state.queue.findIndex((item) => item.id === track.id);
    if (existingIndex < 0 && state.queue.length >= 500) return state;
    const queue = existingIndex < 0 ? [...state.queue, track] : state.queue;
    const index = existingIndex < 0 ? queue.length - 1 : existingIndex;
    return {
      queue,
      currentIndex: index,
      positionSeconds: state.queue[state.currentIndex]?.id === track.id ? state.positionSeconds : 0,
      playing: true,
      seekRequest: null,
      updatedAt: touch(state),
    };
  }),
  playIndex: (index) => set((state) => {
    if (index < 0 || index >= state.queue.length) return state;
    return {
      currentIndex: index,
      positionSeconds: index === state.currentIndex ? state.positionSeconds : 0,
      playing: true,
      seekRequest: null,
      updatedAt: touch(state),
    };
  }),
  moveToPlayNext: (index) => set((state) => {
    if (index < 0 || index >= state.queue.length || index === state.currentIndex) return state;
    const target = index < state.currentIndex ? state.currentIndex : state.currentIndex + 1;
    if (target === index) return state;
    const queue = reorderItems(state.queue, index, target);
    const currentIndex = index < state.currentIndex ? state.currentIndex - 1 : state.currentIndex;
    return { queue, currentIndex, updatedAt: touch(state) };
  }),
  addToQueue: (track) => set((state) => state.queue.length >= 500 ? state : ({ queue: [...state.queue, track], updatedAt: touch(state) })),
  addNext: (track) => set((state) => {
    if (state.queue.length >= 500) return state;
    const nextIndex = Math.min(state.currentIndex + 1, state.queue.length);
    const queue = [...state.queue];
    queue.splice(nextIndex, 0, track);
    return { queue, updatedAt: touch(state) };
  }),
  removeFromQueue: (index) => set((state) => {
    if (index < 0 || index >= state.queue.length) return state;
    const queue = state.queue.filter((_, itemIndex) => itemIndex !== index);
    if (queue.length === 0) return { queue, currentIndex: 0, positionSeconds: 0, playing: false, sleepTimerMode: "off", sleepTimerEndsAt: null, seekRequest: null, updatedAt: touch(state) };
    if (index < state.currentIndex) return { queue, currentIndex: state.currentIndex - 1, updatedAt: touch(state) };
    if (index === state.currentIndex) return { queue, currentIndex: Math.min(index, queue.length - 1), positionSeconds: 0, playing: false, seekRequest: null, updatedAt: touch(state) };
    return { queue, updatedAt: touch(state) };
  }),
  moveQueueItem: (from, to) => set((state) => {
    const queue = reorderItems(state.queue, from, to);
    let currentIndex = state.currentIndex;
    if (from === state.currentIndex) currentIndex = to;
    else if (from < state.currentIndex && to >= state.currentIndex) currentIndex -= 1;
    else if (from > state.currentIndex && to <= state.currentIndex) currentIndex += 1;
    return { queue, currentIndex, updatedAt: touch(state) };
  }),
  clearQueue: () => set((state) => ({ queue: [], currentIndex: 0, positionSeconds: 0, playing: false, seekRequest: null, sleepTimerMode: "off", sleepTimerEndsAt: null, updatedAt: touch(state) })),
  nextTrack: () => set((state) => {
    const next = getNextQueueIndex({
      length: state.queue.length,
      currentIndex: state.currentIndex,
      shuffle: state.shuffle,
      repeat: state.repeat === "one" ? "off" : state.repeat,
    });
    return next === undefined
      ? { playing: false, positionSeconds: 0, seekRequest: null, updatedAt: touch(state) }
      : { currentIndex: next, positionSeconds: 0, playing: true, seekRequest: null, updatedAt: touch(state) };
  }),
  previousTrack: () => set((state) => {
    if (state.positionSeconds > 3) return { positionSeconds: 0, playing: true, updatedAt: touch(state) };
    const previous = getPreviousQueueIndex({ length: state.queue.length, currentIndex: state.currentIndex, repeat: state.repeat });
    return previous === undefined ? { positionSeconds: 0, playing: true, updatedAt: touch(state) } : { currentIndex: previous, positionSeconds: 0, playing: true, seekRequest: null, updatedAt: touch(state) };
  }),
  setPosition: (seconds) => set((state) => ({ positionSeconds: Math.min(7_200, Math.max(0, seconds)), updatedAt: touch(state) })),
  setVolume: (volume) => set((state) => ({ volume: Math.min(1, Math.max(0, volume)), updatedAt: touch(state) })),
  setPlaying: (playing) => set((state) => ({ playing, updatedAt: touch(state) })),
  toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle, updatedAt: touch(state) })),
  cycleRepeat: () => set((state) => ({ repeat: state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off", updatedAt: touch(state) })),
  setSleepTimerMode: (mode) => set({ sleepTimerMode: mode, sleepTimerEndsAt: getSleepTimerDeadline(mode, Date.now()) }),
  setAutoplay: (autoplay) => set({ autoplay }),
  continueWith: (tracks) => set((state) => {
    const known = new Set(state.queue.map((track) => track.id));
    const fresh = tracks.filter((track) => !known.has(track.id)).slice(0, Math.max(0, 500 - state.queue.length));
    if (!fresh.length) return state;
    const queue = [...state.queue, ...fresh];
    return { queue, currentIndex: state.queue.length, positionSeconds: 0, playing: true, seekRequest: null, updatedAt: touch(state) };
  }),
  seekToTrack: (track, seconds) => set((state) => {
    const existingIndex = state.queue.findIndex((item) => item.id === track.id);
    if (existingIndex < 0 && state.queue.length >= 500) return state;
    const queue = existingIndex < 0 ? [...state.queue, track] : state.queue;
    const index = existingIndex < 0 ? queue.length - 1 : existingIndex;
    const boundedSeconds = Math.max(0, Math.min(7_200, seconds));
    return {
      queue,
      currentIndex: index,
      positionSeconds: boundedSeconds,
      playing: true,
      updatedAt: touch(state),
      seekRequest: { trackId: track.id, seconds: boundedSeconds, requestId: Date.now() },
    };
  }),
  consumeSeekRequest: (requestId) => set((state) => state.seekRequest?.requestId === requestId ? { seekRequest: null } : state),
  hydrateSyncedState: (input) => set({
    queue: input.queue,
    currentIndex: Math.max(0, Math.min(input.currentIndex, Math.max(input.queue.length - 1, 0))),
    positionSeconds: input.queue.length ? Math.max(0, input.positionSeconds) : 0,
    volume: Math.min(1, Math.max(0, input.volume)),
    shuffle: input.shuffle,
    repeat: input.repeat,
    playing: false,
    seekRequest: null,
    sleepTimerMode: "off",
    sleepTimerEndsAt: null,
    updatedAt: input.updatedAt,
    serverUpdatedAt: input.updatedAt,
    syncedUserId: input.syncedUserId,
  }),
  markServerSynced: (updatedAt) => set((state) => ({ serverUpdatedAt: Math.max(state.serverUpdatedAt, updatedAt) })),
  adoptSyncedUser: (userId, serverUpdatedAt) => set((state) => ({
    syncedUserId: userId,
    serverUpdatedAt: Math.min(serverUpdatedAt, state.updatedAt - 1),
  })),
  resetPlayer: () => set({
    queue: [],
    currentIndex: 0,
    positionSeconds: 0,
    playing: false,
    seekRequest: null,
    sleepTimerMode: "off",
    sleepTimerEndsAt: null,
    updatedAt: 0,
    serverUpdatedAt: 0,
    syncedUserId: null,
  }),
}), {
  name: "islamiclib-player",
  storage: createJSONStorage(() => ({
    getItem: readMigratedLocalStorageItem,
    setItem: writeMigratedLocalStorageItem,
    removeItem: removeMigratedLocalStorageItem,
  })),
  partialize: (state) => ({
    queue: state.queue,
    currentIndex: state.currentIndex,
    positionSeconds: state.positionSeconds,
    volume: state.volume,
    shuffle: state.shuffle,
    repeat: state.repeat,
    autoplay: state.autoplay,
    updatedAt: state.updatedAt,
    serverUpdatedAt: state.serverUpdatedAt,
    syncedUserId: state.syncedUserId,
  }),
}));

function touch(state: Pick<PlayerState, "updatedAt" | "serverUpdatedAt">) {
  return Math.max(Date.now(), state.updatedAt + 1, state.serverUpdatedAt + 1);
}
