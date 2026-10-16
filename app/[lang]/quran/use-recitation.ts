"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { defaultQuranReciter, type QuranReciterId } from "@/lib/quran/reciters";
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
  /** Memorisation session: repeat each verse and the whole passage. */
  hifz: HifzSession | null;
};

/** Repeat counts of 0 mean "until stopped". */
export type HifzPlan = { start: number; end: number; verseRepeats: number; rangeRepeats: number };
export type HifzSession = HifzPlan & { verseRound: number; rangeRound: number };

const idle: RecitationState = { surah: null, verse: null, playing: false, loading: false, repeat: false, single: false, hifz: null };

/** What the memorisation loop does when a verse finishes (pure, so it can be tested). */
export function nextHifzStep(session: HifzSession, verse: number):
  | { action: "repeat"; session: HifzSession }
  | { action: "advance"; verse: number; session: HifzSession }
  | { action: "restart"; verse: number; session: HifzSession }
  | { action: "finish" } {
  if (session.verseRepeats === 0 || session.verseRound < session.verseRepeats) return { action: "repeat", session: { ...session, verseRound: session.verseRound + 1 } };
  if (verse < session.end) return { action: "advance", verse: verse + 1, session: { ...session, verseRound: 1 } };
  if (session.rangeRepeats === 0 || session.rangeRound < session.rangeRepeats) return { action: "restart", verse: session.start, session: { ...session, verseRound: 1, rangeRound: session.rangeRound + 1 } };
  return { action: "finish" };
}

/**
 * Verse-by-verse recitation in the selected published human reciter’s voice. Playback continues through the surah, pauses the
 * nasheed player while it runs, and stops if a nasheed starts playing.
 */
export function useRecitation(reciterId: QuranReciterId = defaultQuranReciter) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stateRef = useRef<RecitationState>(idle);
  // The "ended" listener advances through the surah via this ref, which always holds the latest loader.
  const loadRef = useRef<((surah: number, verse: number, options?: { single?: boolean; keepHifz?: boolean }) => void) | null>(null);
  const [state, setState] = useState<RecitationState>(idle);

  const update = useCallback((patch: Partial<RecitationState>) => {
    stateRef.current = { ...stateRef.current, ...patch };
    setState(stateRef.current);
  }, []);

  const load = useCallback((surah: number, verse: number, options: { single?: boolean; keepHifz?: boolean } = {}) => {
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
        if (current.hifz) {
          const step = nextHifzStep(current.hifz, current.verse);
          if (step.action === "repeat") { update({ hifz: step.session }); void audioRef.current?.play(); return; }
          if (step.action === "finish") {
            update({ playing: false, hifz: null });
            showToast("Memorisation session complete", "success", { description: "Recite it back from memory, then check yourself by tapping the verses." });
            return;
          }
          update({ hifz: step.session });
          loadRef.current?.(current.surah, step.verse, { keepHifz: true });
          return;
        }
        if (current.repeat) { void audioRef.current?.play(); return; }
        if (current.single || current.verse >= surahVerseCounts[current.surah - 1]) { update({ playing: false }); return; }
        loadRef.current?.(current.surah, current.verse + 1);
      });
    }
    update({ surah, verse, loading: true, ...(options.single !== undefined ? { single: options.single } : {}), ...(options.keepHifz ? {} : { hifz: null }) });
    audio.src = recitationUrl(surah, verse, reciterId);
    // Only one thing plays at a time: hold the nasheed player while the recitation runs.
    if (usePlayerStore.getState().playing) usePlayerStore.getState().setPlaying(false);
    void audio.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      update({ playing: false, loading: false });
    });
  }, [update, reciterId]);

  useLayoutEffect(() => { loadRef.current = load; }, [load]);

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
    const hifz = stateRef.current.hifz;
    // Skipping inside a memorisation passage keeps the session and starts the new verse's repeats afresh.
    if (hifz && next >= hifz.start && next <= hifz.end) {
      update({ hifz: { ...hifz, verseRound: 1 } });
      load(surah, next, { keepHifz: true });
      return;
    }
    load(surah, next);
  }, [load, update]);

  const setRepeat = useCallback((repeat: boolean) => update({ repeat }), [update]);

  /** Starts a memorisation loop over verses `plan.start`–`plan.end` of `surah`. */
  const playRange = useCallback((surah: number, plan: HifzPlan) => {
    const total = surahVerseCounts[surah - 1];
    const start = Math.max(1, Math.min(total, Math.floor(plan.start)));
    const end = Math.max(start, Math.min(total, Math.floor(plan.end)));
    update({ repeat: false, single: false, hifz: { start, end, verseRepeats: Math.max(0, plan.verseRepeats), rangeRepeats: Math.max(0, plan.rangeRepeats), verseRound: 1, rangeRound: 1 } });
    load(surah, start, { keepHifz: true });
  }, [load, update]);

  // A nasheed starting elsewhere takes over the speakers.
  useEffect(() => usePlayerStore.subscribe((player, previous) => {
    if (player.playing && !previous.playing && audioRef.current && !audioRef.current.paused) audioRef.current.pause();
  }), []);

  // Also runs when Activity hides the reader. A new reciter must never resume an old voice.
  useLayoutEffect(() => () => { stop(); }, [reciterId, stop]);

  const play = useCallback((surah: number, verse: number, options: { single?: boolean } = {}) => load(surah, verse, options), [load]);

  return { state, play, playRange, toggle, stop, step, setRepeat };
}
