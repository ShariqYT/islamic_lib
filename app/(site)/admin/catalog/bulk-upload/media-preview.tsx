"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { lyricWordCaptureProgress, parseLyricEditorLines, type LyricWordTimes } from "@/lib/lyrics/editor";
import { LyricTimingTools } from "@/app/ui/lyric-timing-tools";

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** URLs exist only while a preview is mounted and are released on replacement or removal. */
function useLocalUrl(file: File | undefined, enabled: boolean) {
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    if (!file || !enabled) return;
    const url = URL.createObjectURL(file);
    // Creating and revoking the browser resource must be paired in the effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file, enabled]);
  return enabled && preview && preview.file === file ? preview.url : "";
}

type AudioPreviewProps = { file: File; active?: boolean; lyrics?: string; translation?: string; lineTimes?: Array<number | undefined>; onLineTimesChange?: (times: Array<number | undefined>) => void; wordTimes?: LyricWordTimes; onWordTimesChange?: (times: LyricWordTimes) => void; locked?: boolean };

function AudioPlayer({ file, active = true, lyrics = "", translation = "", lineTimes = [], onLineTimesChange, wordTimes = [], onWordTimesChange, locked }: AudioPreviewProps) {
  const url = useLocalUrl(file, true);
  const audio = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  useEffect(() => { if (!active) audio.current?.pause(); }, [active]);
  return url ? <div>
    <audio ref={audio} controls preload="metadata" src={url} aria-label={`Audio preview for ${file.name}`} onLoadedMetadata={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)} onTimeUpdate={event => setPosition(event.currentTarget.currentTime)} />
    <p className="bulk-help">Preview is local to your browser. Playback depends on your browser’s supported formats.</p>
    {lyrics.trim() && onLineTimesChange && <LyricTimingTools lyricsText={lyrics} translationText={translation} manualLineTimes={lineTimes} manualWordTimes={wordTimes} onSetManualWordTimes={onWordTimesChange} getCurrentTime={() => audio.current?.currentTime ?? position} onSetPlaybackRate={rate => { if (audio.current) audio.current.playbackRate = rate; }} durationSeconds={duration} currentTimeSeconds={position} readOnly={locked} onSetManualLineTimes={onLineTimesChange} onSeek={seconds => { if (audio.current) { audio.current.currentTime = seconds; setPosition(seconds); } }} />}
    {lyrics.trim() && locked && <p className="bulk-help">Timing is locked for an upload already started. Withdraw it in review to edit.</p>}
  </div> : null;
}

export function AudioPreview(props: AudioPreviewProps) {
  const [open, setOpen] = useState(false);
  return <div className="bulk-audio-preview">
    <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? "Close audio preview" : "Preview audio"}</button>
    {!open && (props.lineTimes ?? []).some(time => typeof time === "number") && <p className="bulk-help" role="status">{(props.lineTimes ?? []).filter(time => typeof time === "number").length} line timestamps retained in this draft.</p>}
    {!open && lyricWordCaptureProgress(parseLyricEditorLines(props.lyrics ?? ""), props.wordTimes ?? []).captured > 0 && <p className="bulk-help" role="status">{lyricWordCaptureProgress(parseLyricEditorLines(props.lyrics ?? ""), props.wordTimes ?? []).captured} word timestamps retained in this draft.</p>}
    {open && <AudioPlayer {...props} />}
  </div>;
}

export function ArtworkPreview({ file }: { file: File }) {
  const url = useLocalUrl(file, true);
  const [loaded, setLoaded] = useState<{ url: string; dimensions: string }>({ url: "", dimensions: "" });
  const [failedUrl, setFailedUrl] = useState("");
  const dimensions = loaded.url === url ? loaded.dimensions : "";
  const failed = !!url && failedUrl === url;
  return <figure className="bulk-artwork-preview">
    {url && !failed ? <Image src={url} alt="Selected cover artwork preview" width={176} height={176} unoptimized onLoad={event => setLoaded({ url, dimensions: `${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight} px` })} onError={() => setFailedUrl(url)} /> : <div className="bulk-artwork-placeholder">{failed ? "Preview unavailable" : "Loading preview…"}</div>}
    <figcaption><strong>Cover preview</strong><span>{file.name}</span><span>{formatSize(file.size)}{dimensions ? ` · ${dimensions}` : ""}</span><small>Recommended: 1200 × 1200 px (1:1). Smaller images are accepted and may look less sharp. JPEG, PNG or WebP · up to 5 MB.</small></figcaption>
  </figure>;
}
