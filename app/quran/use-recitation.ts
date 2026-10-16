"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { recitationUrl, surahVerseCounts } from "@/lib/quran/meta";
import { usePlayerStore } from "@/lib/player/store";
import { showToast } from "@/app/ui/toast-viewport";

export type RecitationState = {
  surah: number | null;
  verse: number | null;
  playing: boolean;
  loading: boolean;
  /** Recite only the current verse again and again. */
  repeat: boolean;
  /** Stop after this verse instead of continuing through the surah. */
  single: boolean;
};

const idle: RecitationState = { surah: null, verse: null, playing: false, loading: false, repeat: false, single: false };

/**
 * Verse-by-verse recitation (Mishary Alafasy). Playback continues through the surah, pauses the
 * nasheed player while it runs, and stops if a nasheed starts playing.
 */
export function useRecitation() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stateRef = useRef<RecitationState>(idle);
  // The "ended" listener advances through the surah via this ref, which always holds the latest loader.
  const loadRef = useRef<((surah: number, verse: number, options?: { single?: boolean }) => void) | null>(null);
  const [state, setState] = useState<RecitationState>(idle);

  const update = useCallback((patch: Partial<RecitationState>) => {
    stateRef.current = { ...stateRef.current, ...patch };
    setState(stateRef.current);
  }, []);

  const load = useCallback((surah: number, verse: number, options: { single?: boolean } = {}) => {
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
      audioRef.current = audio;
      audio.addEventListener("playing", () => update({ playing: true, loading: false }));
      audio.addEventListener("pause", () => update({ playing: false }));
      audio.addEventListener("waiting", () => update({ loading: true }));
      audio.addEventListener("error", () => {
        update({ playing: false, loading: false });
        showToast("The recitation couldn't load", "error", { description: "Check your connection and try again." });
      });
      audio.addEventListener("ended", () => {
        const current = stateRef.current;
        if (current.surah === null || current.verse === null) return;
        if (current.repeat) { void audioRef.current?.play(); return; }
        if (current.single || current.verse >= surahVerseCounts[current.surah - 1]) { update({ playing: false }); return; }
        loadRef.current?.(current.surah, current.verse + 1);
      });
    }
    update({ surah, verse, loading: true, ...(options.single !== undefined ? { single: options.single } : {}) });
    audio.src = recitationUrl(surah, verse);
    // Only one thing plays at a time: hold the nasheed player while the recitation runs.
    if (usePlayerStore.getState().playing) usePlayerStore.getState().setPlaying(false);
    void audio.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      update({ playing: false, loading: false });
    });
  }, [update]);

  useEffect(() => { loadRef.current = load; }, [load]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || stateRef.current.verse === null) return;
    if (audio.paused) {
      if (usePlayerStore.getState().playing) usePlayerStore.getState().setPlaying(false);
      void audio.play().catch(() => update({ playing: false }));
    } else audio.pause();
  }, [update]);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.removeAttribute("src");
    update({ ...idle, repeat: stateRef.current.repeat });
  }, [update]);

  const step = useCallback((direction: 1 | -1) => {
    const { surah, verse } = stateRef.current;
    if (surah === null || verse === null) return;
    const next = verse + direction;
    if (next < 1 || next > surahVerseCounts[surah - 1]) return;
    load(surah, next);
  }, [load]);

  const setRepeat = useCallback((repeat: boolean) => update({ repeat }), [update]);

  // A nasheed starting elsewhere takes over the speakers.
  useEffect(() => usePlayerStore.subscribe((player, previous) => {
    if (player.playing && !previous.playing && audioRef.current && !audioRef.current.paused) audioRef.current.pause();
  }), []);

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  return { state, play: load, toggle, stop, step, setRepeat };
}
