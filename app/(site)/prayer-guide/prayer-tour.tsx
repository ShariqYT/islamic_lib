"use client";

import { ArrowDown as UiArrowDown } from "lucide-react";

import { forwardRef, useLayoutEffect, useImperativeHandle, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Square } from "lucide-react";
import type { TourStep } from "@/lib/worship/prayer-audio";

export type PrayerTourHandle = { playStep: (id: string) => void; stop: () => void };
type Status = "idle" | "loading" | "playing" | "paused" | "reading" | "error" | "complete";
/** One media element owns all playback. Advance on ended, never a guessed duration. */
export const PrayerTour = forwardRef<PrayerTourHandle, { steps: TourStep[]; onStep: (step: TourStep | null) => void }>(function PrayerTour({ steps, onStep }, ref) {
  const audio = useRef<HTMLAudioElement>(null);
  const cursor = useRef({ step: 0, clip: 0, tour: true });
  const request = useRef(0);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phase = useRef<Status>("idle");
  const [status, setStatus] = useState<Status>("idle");
  const [position, setPosition] = useState({ step: 0, clip: 0, tour: true });
  const [message, setMessage] = useState("");
  const active = steps[position.step];
  function update(value: Status) { phase.current = value; setStatus(value); }
  function clearWait() { if (timeout.current) clearTimeout(timeout.current); timeout.current = null; }
  function fail() {
    clearWait(); request.current++; update("error"); audio.current?.pause();
    setMessage("The recording could not play. Retry, or continue to the next step. External recordings need an internet connection.");
  }
  function wait() { clearWait(); timeout.current = setTimeout(fail, 15000); }
  function play(step: number, clip = 0, tour = true) {
    const player = audio.current;
    if (!player || !steps[step]) return;
    clearWait(); const token = ++request.current;
    cursor.current = { step, clip, tour }; setPosition(cursor.current); setMessage("");
    // Set the phase before pausing: pause events from changing tracks must not win.
    update("loading"); player.pause(); onStep(steps[step]);
    const recording = steps[step].clips[clip];
    if (!recording) {
      player.removeAttribute("src"); player.load(); update("reading");
      setMessage(steps[step].silent ? "This is a silent follower step. Read the instruction, then choose Next step when ready." : "A matching recorded recitation is not available for this step. Read and practise it with your teacher, then choose Next step. No substitute recording is played.");
      return;
    }
    document.querySelectorAll<HTMLAudioElement>("audio").forEach((other) => { if (other !== player) other.pause(); });
    player.src = recording.url; player.load(); wait();
    // Invoked directly from the user's click so the first clip is not autoplay-blocked.
    void player.play().then(() => { if (token === request.current) { clearWait(); update("playing"); } }).catch(() => { if (token === request.current) fail(); });
  }
  function finish() { clearWait(); update("complete"); setMessage(position.tour ? "Learning tour complete. Revisit any step below whenever you need." : "Step recording complete. Play another step or restart the full tour."); }
  function next() {
    const current = cursor.current;
    if (current.step + 1 < steps.length) play(current.step + 1, 0, current.tour);
    else finish();
  }
  function ended() {
    if (!audio.current?.ended) return;
    const current = cursor.current;
    if (current.clip + 1 < steps[current.step].clips.length) play(current.step, current.clip + 1, current.tour);
    else if (current.tour) next();
    else finish();
  }
  function stop() {
    request.current++; clearWait(); update("idle");
    if (audio.current) { audio.current.pause(); audio.current.removeAttribute("src"); audio.current.load(); }
    onStep(null); setMessage("");
  }
  function resume() {
    const player = audio.current;
    if (!player) return;
    const token = ++request.current; update("loading"); wait();
    void player.play().then(() => { if (token === request.current) { clearWait(); update("playing"); } }).catch(() => { if (token === request.current) fail(); });
  }
  useImperativeHandle(ref, () => ({ stop, playStep(id) { const index = steps.findIndex((step) => step.id === id); if (index >= 0) play(index, 0, false); } }));
  useLayoutEffect(() => {
    const player = audio.current;
    // This is an operation counter, not a DOM ref: invalidate pending play promises on unmount.
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      request.current++;
      if (timeout.current) clearTimeout(timeout.current);
      phase.current = "idle"; setStatus("idle"); setMessage(""); onStep(null);
      player?.pause(); player?.removeAttribute("src"); player?.load();
    };
  }, [onStep]);
  return <section className="prayer-tour" aria-labelledby="prayer-tour-title" data-status={status}>
    <div className="prayer-tour-intro"><div><span className="worship-eyebrow">Listen · learn · practise</span><h2 id="prayer-tour-title">Your audio learning companion.</h2><p>Recorded Arabic, one movement at a time. The tour opens each rak‘ah and advances after its recitations finish. For learning outside prayer—not a live prayer timer.</p></div><button type="button" className="ui-btn" onClick={() => play(0)}><Play size={17} />{status === "idle" ? "Play learning tour" : "Restart learning tour"}</button></div>
    {status !== "idle" && <div className="prayer-tour-now">
      <div role="status" aria-live="polite"><span className="worship-eyebrow">{position.tour ? "Learning tour" : "Individual step"} · Rak‘ah {active.rakah} · Step {position.step + 1} of {steps.length}</span><h3>{active.title}</h3><button type="button" className="worship-text-link" onClick={() => document.getElementById(`movement-${active.id}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" })}>Show current illustrated step <UiArrowDown size={16} aria-hidden="true" /></button><p>{active.instruction}</p><p className="worship-muted">{status === "loading" ? "Loading recording…" : status === "playing" ? "Playing" : status === "paused" ? "Paused" : ""}{active.clips[position.clip] && ` · ${active.clips[position.clip].label}`}</p>{active.clips[position.clip] && <p className="worship-muted">{active.clips[position.clip].source} · {active.clips[position.clip].note || "Original verse recording; no generated speech."}</p>}</div>
      <div className="prayer-tour-controls">
        <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" disabled={position.step === 0} onClick={() => play(position.step - 1, 0, position.tour)}><SkipBack size={15} /> Previous step</button>
        {(status === "playing" || status === "loading") && <button type="button" className="ui-btn ui-btn-sm" onClick={() => { request.current++; clearWait(); update("paused"); audio.current?.pause(); }}><Pause size={15} /> Pause</button>}
        {status === "paused" && <button type="button" className="ui-btn ui-btn-sm" onClick={resume}><Play size={15} /> Resume</button>}
        {(status === "error" || status === "complete") && <button type="button" className="ui-btn ui-btn-sm" onClick={() => play(position.step, 0, position.tour)}><RotateCcw size={15} /> Retry step</button>}
        <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" disabled={position.step === steps.length - 1 && status !== "reading"} onClick={next}>{position.step === steps.length - 1 ? "Finish learning tour" : "Next step"} <SkipForward size={15} /></button>
        <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={stop}><Square size={14} /> Stop</button>
      </div>
      {message && <p className="worship-note" role={status === "error" ? "alert" : "status"}>{message}</p>}
    </div>}
    <audio ref={audio} controls={status !== "idle" && active.clips.length > 0} preload="none" aria-label="Prayer learning recording" onPlay={(event) => document.querySelectorAll<HTMLAudioElement>("audio").forEach((other) => { if (other !== event.currentTarget) other.pause(); })} onEnded={ended} onError={() => { if (audio.current?.hasAttribute("src")) fail(); }} onPlaying={() => { clearWait(); update("playing"); }} onWaiting={() => { if (phase.current === "playing" || phase.current === "loading") wait(); }} onPause={() => { if (phase.current === "playing" && audio.current?.paused && !audio.current.ended) { clearWait(); update("paused"); } }} />
    <p className="prayer-tour-source">Qur’anic verses stream from <a href="https://alquran.cloud/cdn" target="_blank" rel="noreferrer">AlQuran Cloud</a> in your selected reciter’s voice. Other phrases stream from <a href="https://www.hisnmuslim.com" target="_blank" rel="noreferrer">HisnMuslim.com</a>, whose API does not name the reciter. No generated speech or synthetic fallback. Playback contacts these external providers. Opening takbir, closing salam and Hanafi Qunut currently pause for reading: an established matching recording is not supplied. The tour begins with that opening-takbir reading checkpoint; choose Next step for the first available recording.</p>
  </section>;
});
