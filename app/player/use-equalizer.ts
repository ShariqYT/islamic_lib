"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { EQ_FREQUENCIES, EQ_PRESETS, clampEqGain } from "@/lib/player/equalizer";

type ActiveGraph = { url: string; context: AudioContext };

/** EQ is opt-in. Never capture a cross-origin media element before confirming CORS access. */
export function useEqualizer(audioRef: RefObject<HTMLAudioElement | null>, url: string, preservePosition: (value: number) => void) {
  const [graph, setGraph] = useState<ActiveGraph | null>(null);
  const [bands, setBands] = useState<number[]>([0, 0, 0, 0, 0]);
  const [preset, setPreset] = useState("Flat");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const currentUrl = useRef(url);
  useEffect(() => { currentUrl.current = url; }, [url]);
  const generation = useRef(0);
  const filters = useRef<BiquadFilterNode[]>([]);
  const active = !!graph && graph.url === url && !!url;

  const disable = useCallback(() => {
    generation.current += 1;
    if (audioRef.current && Number.isFinite(audioRef.current.currentTime)) preservePosition(audioRef.current.currentTime);
    setPending(false); setGraph(null); setError("");
  }, [audioRef, preservePosition]);

  const fallback = useCallback(() => {
    generation.current += 1;
    setPending(false);
    setError("This recording cannot use the equalizer. Normal playback has been restored.");
    setGraph(null);
  }, []);

  const enable = useCallback(async () => {
    if (!url || pending || active) return;
    const id = ++generation.current;
    let context: AudioContext | null = null;
    setError(""); setPending(true);
    try {
      const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) throw new Error("Your browser does not support the equalizer.");
      context = new Ctor();
      // Resume directly in the user gesture before awaiting the stream check.
      const resumed = context.resume().then(() => true, () => false);
      const parsed = new URL(url, window.location.href);
      if (parsed.protocol !== "blob:" && parsed.origin !== window.location.origin) {
        const response = await fetch(url, { mode: "cors", headers: { Range: "bytes=0-0" }, signal: AbortSignal.timeout(10_000) });
        void response.body?.cancel().catch(() => undefined);
        if (!response.ok || response.type === "opaque") throw new Error("The audio host does not permit equalizer access. Normal playback is unchanged.");
      }
      const running = await resumed;
      if (!running || context.state !== "running") throw new Error("Your browser could not start the equalizer. Normal playback is unchanged.");
      if (id !== generation.current || currentUrl.current !== url) { await context.close(); return; }
      if (audioRef.current && Number.isFinite(audioRef.current.currentTime)) preservePosition(audioRef.current.currentTime);
      setGraph({ url, context });
      context = null;
    } catch {
      if (id === generation.current) setError("Equalizer unavailable for this recording or browser. Normal playback is unchanged.");
    } finally {
      if (context && context.state !== "closed") void context.close().catch(() => undefined);
      if (id === generation.current) setPending(false);
    }
  }, [active, audioRef, pending, preservePosition, url]);

  useEffect(() => {
    if (!active || !graph) return;
    const audio = audioRef.current;
    if (!audio) return;
    try {
      const source = graph.context.createMediaElementSource(audio);
      const nodes = EQ_FREQUENCIES.map((frequency, index) => {
        const filter = graph.context.createBiquadFilter();
        filter.type = index === 0 ? "lowshelf" : index === 4 ? "highshelf" : "peaking";
        filter.frequency.value = frequency; filter.Q.value = 1.1;
        return filter;
      });
      filters.current = nodes;
      source.connect(nodes[0]);
      for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
      nodes[nodes.length - 1].connect(graph.context.destination);
      // Apply the values already selected when the new graph comes online.
      nodes.forEach((node, i) => { node.gain.value = bands[i] ?? 0; });
      return () => {
        filters.current = [];
        source.disconnect(); nodes.forEach((node) => node.disconnect());
        void graph.context.close().catch(() => undefined);
      };
    } catch {
      void graph.context.close().catch(() => undefined);
      queueMicrotask(() => {
        setError("Equalizer could not start. Normal playback has been restored.");
        setGraph(null);
      });
    }
  // The graph is rebuilt only when the audio element changes; gains are updated separately.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, audioRef, graph]);

  useEffect(() => {
    filters.current.forEach((node, index) => { node.gain.value = bands[index] ?? 0; });
  }, [bands]);
  useEffect(() => () => { generation.current += 1; }, []);

  const choosePreset = (name: string) => {
    const selected = EQ_PRESETS.find((item) => item.name === name);
    if (selected) { setBands([...selected.bands]); setPreset(selected.name); }
  };
  const setBand = (index: number, value: number) => {
    if (index < 0 || index >= EQ_FREQUENCIES.length) return;
    setBands((old) => old.map((gain, i) => i === index ? clampEqGain(value) : gain)); setPreset("Custom");
  };
  return { active, pending, error, bands, preset, enable, disable, fallback, choosePreset, setBand };
}
export type EqualizerState = ReturnType<typeof useEqualizer>;
