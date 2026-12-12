"use client";

import { ExternalLink as UiExternalLink } from "lucide-react";

import { useRef, useState } from "react";
import { SelectField } from "@/app/ui/select";
export type LearningClip = { label: string; url: string };
/** Explicit opt-in streaming only: no autoplay or downloaded/rehosted recordings. */
export function LearningAudio({ clips, onPlay }: { clips: LearningClip[]; onPlay?: () => void }) {
  const [selected, setSelected] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  if (!clips.length) return <p className="worship-muted">A verified recording for this exact phrase is not included yet. Please learn its pronunciation with your teacher.</p>;
  return <div className="learning-audio"><label>Recorded Arabic · learning mode<SelectField aria-label="Choose recitation" value={String(selected)} onValueChange={(value) => { audio.current?.pause(); setSelected(Number(value)); setError(false); }} options={clips.map((clip, i) => ({ value: String(i), label: clip.label }))} /></label>
    {!loaded ? <button className="worship-control" onClick={() => setLoaded(true)}>Enable recorded audio</button> : <audio key={clips[selected].url} ref={audio} controls preload="none" src={clips[selected].url} onPlay={() => { onPlay?.(); document.querySelectorAll("audio").forEach((other) => { if (other !== audio.current) other.pause(); }); }} onError={() => setError(true)} />}
    {error && <p role="status">The recording could not load. Check your connection or <a href={clips[selected].url} target="_blank" rel="noreferrer">open it at the source <UiExternalLink size={14} aria-hidden="true" /></a>.</p>}
    <small>External recording from {clips[selected].url.includes("hisnmuslim") ? "HisnMuslim.com" : "AlQuran Cloud"}. Enabling audio contacts that provider. Some recordings include repetitions or fuller wording. No audio is generated or hosted here.</small>
  </div>;
}
