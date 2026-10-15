"use client";

import Image from "next/image";
import { FileDropzone } from "@/app/ui/file-dropzone";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AudioLines, CheckCircle2, Clock3, ImagePlus, LoaderCircle, RotateCcw, UploadCloud } from "lucide-react";
import { estimateLyricTimeline } from "@/lib/lyrics/auto-timing";
import { catalogLanguages } from "@/lib/validation/catalog";
import { showToast } from "@/app/ui/toast-viewport";

type UploadLinks = { uploadUrl: string; artworkUploadUrl?: string };
type UploadStart = UploadLinks & { submissionId: string };

export function UploadForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(1);
  const [summary, setSummary] = useState({ title: "", artist: "", album: "", language: "" });
  const [file, setFile] = useState<File | null>(null);
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [audioPreviewUrl, setAudioPreviewUrl] = useState("");
  const [artworkPreviewUrl, setArtworkPreviewUrl] = useState("");
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [previewPositionSeconds, setPreviewPositionSeconds] = useState(0);
  const [lyricsText, setLyricsText] = useState("");
  const [manualLineTimes, setManualLineTimes] = useState<Array<number | undefined>>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState<"idle" | "preparing" | "uploading" | "verifying">("idle");
  const audioPreviewRef = useRef("");
  const artworkPreviewRef = useRef("");
  const audioElementRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    return () => {
      if (audioPreviewRef.current) URL.revokeObjectURL(audioPreviewRef.current);
      if (artworkPreviewRef.current) URL.revokeObjectURL(artworkPreviewRef.current);
    };
  }, []);

  function selectAudioFile(nextFile: File | null) {
    if (audioPreviewRef.current) URL.revokeObjectURL(audioPreviewRef.current);
    setError("");
    if (nextFile && nextFile.size > 100 * 1024 * 1024) {
      setError("Audio files must be 100 MB or smaller.");
    }
    audioPreviewRef.current = nextFile ? URL.createObjectURL(nextFile) : "";
    setAudioPreviewUrl(audioPreviewRef.current);
    setAudioDuration(null);
    setPreviewPositionSeconds(0);
    setFile(nextFile);
  }

  function selectArtworkFile(nextFile: File | null) {
    if (artworkPreviewRef.current) URL.revokeObjectURL(artworkPreviewRef.current);
    setError("");
    if (nextFile && nextFile.size > 5 * 1024 * 1024) {
      setError("Artwork files must be 5 MB or smaller.");
    }
    artworkPreviewRef.current = nextFile ? URL.createObjectURL(nextFile) : "";
    setArtworkPreviewUrl(artworkPreviewRef.current);
    setArtworkFile(nextFile);
  }

  async function requestUploadUrl(id: string): Promise<UploadLinks> {
    const response = await fetch(`/api/submissions/${id}/upload-url`, { method: "POST" });
    const result: UploadLinks & { error?: string } = await response.json();
    if (!response.ok || !result.uploadUrl) throw new Error(result.error ?? "Could not resume this upload.");
    return result;
  }

  async function uploadAndSubmit(id: string, links?: UploadLinks) {
    if (!file) throw new Error("Choose the same audio file you selected for this submission.");
    const uploadLinks = links ?? await requestUploadUrl(id);
    if (artworkFile && !uploadLinks.artworkUploadUrl) throw new Error("The private artwork upload could not be resumed. Start a new submission and try again.");
    setUploadStage("uploading");
    setUploadProgress(0);
    const totalBytes = file.size + (artworkFile ? artworkFile.size : 0);
    let audioLoaded = 0;
    let artworkLoaded = 0;
    const updateProgress = () => setUploadProgress(totalBytes ? Math.min(100, Math.round(((audioLoaded + artworkLoaded) / totalBytes) * 100)) : 0);
    await Promise.all([
      uploadWithProgress(uploadLinks.uploadUrl, file, (loaded) => { audioLoaded = loaded; updateProgress(); }),
      ...(artworkFile && uploadLinks.artworkUploadUrl
        ? [uploadWithProgress(uploadLinks.artworkUploadUrl, artworkFile, (loaded) => { artworkLoaded = loaded; updateProgress(); })]
        : []),
    ]);
    setUploadProgress(100);
    setUploadStage("verifying");
    setMessage("Checking the uploaded audio…");
    const completion = await fetch(`/api/submissions/${id}/complete`, { method: "POST" });
    const result: { error?: string } = await completion.json();
    if (!completion.ok) throw new Error(result.error ?? "The audio could not be verified.");
    setMessage("Your nasheed is safely stored and waiting for review.");
    showToast("Your nasheed is safely stored and waiting for review.");
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError("Choose an audio file to continue.");
      return;
    }
    if (file.size > 100 * 1024 * 1024 || (artworkFile && artworkFile.size > 5 * 1024 * 1024)) {
      setError("Choose audio up to 100 MB and artwork up to 5 MB.");
      setStep(2);
      return;
    }
    if (!file.type) {
      setError("Your browser could not identify this audio format. Choose a supported audio file.");
      return;
    }
    if (artworkFile && !artworkFile.type) {
      setError("Your browser could not identify the artwork format. Choose a JPEG, PNG, or WebP image.");
      return;
    }

    setPending(true);
    setError("");
    setMessage("Preparing a private upload…");
    setUploadStage("preparing");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.get("title"),
          artistName: form.get("artistName"),
          albumTitle: form.get("albumTitle") || undefined,
          language: form.get("language"),
          description: form.get("description") || undefined,
          credits: form.get("credits") || undefined,
          lyrics: serializeLyricsWithLineTimes(String(form.get("lyrics") ?? ""), manualLineTimes) || undefined,
          translation: form.get("translation") || undefined,
          translationLanguage: form.get("translationLanguage") || undefined,
          rightsDeclaration: form.get("rightsDeclaration") === "on",
          offlinePermissionDeclaration: form.get("offlinePermissionDeclaration") === "on",
          audio: { filename: file.name, contentType: file.type, sizeBytes: file.size },
          artwork: artworkFile ? { filename: artworkFile.name, contentType: artworkFile.type, sizeBytes: artworkFile.size } : undefined,
        }),
      });
      const result: UploadStart & { error?: string } = await response.json();
      if (!response.ok || !result.submissionId || !result.uploadUrl) throw new Error(result.error ?? "Could not start this submission.");
      if (artworkFile && !result.artworkUploadUrl) throw new Error("Could not prepare a private artwork upload.");
      setSubmissionId(result.submissionId);
      await uploadAndSubmit(result.submissionId, result);
      formElement.reset();
      setLyricsText("");
      setManualLineTimes([]);
      selectAudioFile(null);
      selectArtworkFile(null);
    } catch (uploadError) {
      setMessage("");
      const message = uploadError instanceof Error ? uploadError.message : "Could not upload this audio.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending(false);
      setUploadStage("idle");
    }
  }

  async function retry() {
    if (!submissionId) return;
    setPending(true);
    setError("");
    setMessage("Resuming your private upload…");
    setUploadStage("preparing");
    try {
      await uploadAndSubmit(submissionId);
    } catch (uploadError) {
      setMessage("");
      const message = uploadError instanceof Error ? uploadError.message : "Could not resume this upload.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending(false);
      setUploadStage("idle");
    }
  }

  function validateSteps(through: number) {
    const form = formRef.current;
    if (!form) return false;
    for (let index = 1; index <= through; index++) {
      const fields = form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[data-upload-step="${index}"] input, [data-upload-step="${index}"] select, [data-upload-step="${index}"] textarea`);
      const invalid = Array.from(fields).find((field) => !field.disabled && !field.checkValidity());
      if (invalid) {
        setStep(index);
        requestAnimationFrame(() => { invalid.reportValidity(); invalid.focus(); });
        return false;
      }
    }
    return true;
  }

  function goToStep(target: number) {
    if (pending || (target > step && !validateSteps(target - 1))) return;
    if (target > 2 && ((file && file.size > 100 * 1024 * 1024) || (artworkFile && artworkFile.size > 5 * 1024 * 1024))) {
      setError("Choose audio up to 100 MB and artwork up to 5 MB.");
      setStep(2);
      return;
    }
    const data = new FormData(formRef.current!);
    setSummary({
      title: String(data.get("title") ?? ""),
      artist: String(data.get("artistName") ?? ""),
      album: String(data.get("albumTitle") ?? ""),
      language: String(data.get("language") ?? ""),
    });
    setStep(target);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[data-upload-step="${target}"] legend`)?.focus());
  }

  function submitStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) { goToStep(step + 1); return; }
    if (validateSteps(3)) void start(event);
  }

  return (
    <form ref={formRef} className="auth-form upload-form" onSubmit={submitStep} noValidate>
      <nav className="upload-steps" aria-label="Submission steps">{["The details", "Audio & artwork", "Review & submit"].map((title, index) => <button key={title} type="button" aria-current={step === index + 1 ? "step" : undefined} onClick={() => goToStep(index + 1)} disabled={pending}><span>{step > index + 1 ? <CheckCircle2 size={15} /> : `0${index + 1}`}</span><strong>{title}</strong></button>)}</nav>
      <fieldset className="upload-step" data-upload-step="1" hidden={step !== 1}><legend tabIndex={-1}>Start with the story.</legend><p className="upload-step-intro">Tell listeners what they’re hearing and give every contributor their credit.</p>
      <label htmlFor="upload-title">Nasheed title</label>
      <input id="upload-title" name="title" required maxLength={180} disabled={pending || Boolean(submissionId)} />

      <label htmlFor="upload-artist">Artist name</label>
      <input id="upload-artist" name="artistName" required maxLength={120} disabled={pending || Boolean(submissionId)} />

      <label htmlFor="upload-album">Album <span className="field-hint">optional</span></label>
      <input id="upload-album" name="albumTitle" maxLength={180} disabled={pending || Boolean(submissionId)} />

      <label htmlFor="upload-language">Language</label>
      <select id="upload-language" name="language" defaultValue="Arabic" disabled={pending || Boolean(submissionId)}>
        {catalogLanguages.map((language) => <option key={language} value={language}>{language}</option>)}
      </select>

      <label htmlFor="upload-description">Description <span className="field-hint">optional</span></label>
      <textarea id="upload-description" name="description" maxLength={4_000} rows={3} disabled={pending || Boolean(submissionId)} />

      <label htmlFor="upload-credits">Credits <span className="field-hint">optional</span></label>
      <textarea id="upload-credits" name="credits" maxLength={2_000} rows={2} placeholder="Composer, lyricist, performers, production…" disabled={pending || Boolean(submissionId)} />

      <label htmlFor="upload-lyrics">Lyrics <span className="field-hint">optional</span></label>
      <textarea id="upload-lyrics" name="lyrics" maxLength={20_000} rows={5} value={lyricsText} onChange={(event) => { setLyricsText(event.currentTarget.value); setManualLineTimes([]); }} placeholder="Write or paste the lyrics, one line at a time." disabled={pending || Boolean(submissionId)} />
      <p className="upload-file-hint">No timestamps required. After upload, live lyric timing is automatically estimated from the recording length. For closer timing, use the one-click line sync controls in the audio preview below.</p>

      <label htmlFor="upload-translation">Translation <span className="field-hint">optional</span></label>
      <textarea id="upload-translation" name="translation" maxLength={20_000} rows={4} disabled={pending || Boolean(submissionId)} />
      <label htmlFor="upload-translation-language">Translation language <span className="field-hint">for the translation above</span></label>
      <select id="upload-translation-language" name="translationLanguage" defaultValue="English" disabled={pending || Boolean(submissionId)}>
        {["English", "Hindi", "Urdu", "Bengali", "Other"].map((language) => <option value={language} key={language}>{language}</option>)}
      </select>
      <p className="upload-file-hint">Only provide a translation you can verify. Machine translations can miss cultural and devotional meaning.</p>

      </fieldset>
      <fieldset className="upload-step" data-upload-step="2" hidden={step !== 2}><legend tabIndex={-1}>Make it sound like you.</legend><p className="upload-step-intro">Add your original recording, preview it, and choose optional cover artwork.</p>
      <label htmlFor="upload-audio">Audio file</label>
      <FileDropzone id="upload-audio" name="audio" kind="audio" file={file} required accept=".aac,.flac,.m4a,.mp3,.mp4,.oga,.ogg,.opus,.wav,.webm" disabled={pending || Boolean(submissionId)} onSelect={selectAudioFile} />
      <p className="upload-file-hint">MP3, AAC, FLAC, MP4/M4A, Ogg, WAV, or WebM · up to 100 MB</p>
      {audioPreviewUrl && <section className="upload-audio-preview" aria-label="Audio preview">
        <div className="upload-preview-heading"><span className="upload-preview-icon"><AudioLines size={17} aria-hidden="true" /></span><div><strong>Preview your recording</strong><span>{file?.name} · {file ? formatBytes(file.size) : ""}{audioDuration !== null ? ` · ${formatDuration(audioDuration)}` : ""}</span></div><CheckCircle2 size={17} aria-label="Ready to preview" /></div>
        <audio ref={audioElementRef} controls preload="metadata" src={audioPreviewUrl} onLoadedMetadata={(event) => { const duration = event.currentTarget.duration; if (Number.isFinite(duration)) setAudioDuration(duration); }} onTimeUpdate={(event) => setPreviewPositionSeconds(event.currentTarget.currentTime)} />
        <LyricTimingTools
          lyricsText={lyricsText}
          manualLineTimes={manualLineTimes}
          durationSeconds={audioDuration ?? 0}
          currentTimeSeconds={previewPositionSeconds}
          onSetManualLineTimes={setManualLineTimes}
          onSeek={(seconds) => { if (audioElementRef.current) audioElementRef.current.currentTime = seconds; }}
        />
      </section>}

      <label htmlFor="upload-artwork">Cover artwork <span className="field-hint">optional</span></label>
      <FileDropzone id="upload-artwork" name="artwork" kind="artwork" file={artworkFile} accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={pending || Boolean(submissionId)} onSelect={selectArtworkFile} onClear={() => selectArtworkFile(null)} />
      <p className="upload-file-hint">JPEG, PNG, or WebP · up to 5 MB · kept private until approval</p>
      {artworkPreviewUrl && <figure className="upload-artwork-preview"><Image src={artworkPreviewUrl} alt="Selected cover artwork preview" width={176} height={176} unoptimized /><figcaption><ImagePlus size={14} aria-hidden="true" /> Cover preview <span>{artworkFile ? formatBytes(artworkFile.size) : ""}</span></figcaption></figure>}

      <p className="upload-lyrics-sync-hint">Automatic timing is an estimate based on lyric length and the verified audio duration; it does not recognize words in the recording. You can tighten it by capturing the start of each line in the preview. Word highlighting is paced automatically between lines, so you never need to timestamp every word.</p>

      </fieldset>
      <fieldset className="upload-step" data-upload-step="3" hidden={step !== 3}><legend tabIndex={-1}>One last look.</legend><p className="upload-step-intro">Make sure the details are right and confirm your permission to share.</p>
      <dl className="upload-review-summary"><div><dt>Recording</dt><dd>{summary.title || "Untitled recording"}</dd></div><div><dt>Artist</dt><dd>{summary.artist || "—"}</dd></div><div><dt>Album</dt><dd>{summary.album || "Single release"}</dd></div><div><dt>Language</dt><dd>{summary.language || "—"}</dd></div><div><dt>Audio</dt><dd>{file ? `${file.name} (${formatBytes(file.size)}${audioDuration !== null ? ` · ${formatDuration(audioDuration)}` : ""})` : "No audio selected"}</dd></div><div><dt>Artwork</dt><dd>{artworkFile ? `${artworkFile.name} (${formatBytes(artworkFile.size)})` : "No artwork — optional"}</dd></div><div><dt>Lyrics</dt><dd>{lyricsText.trim() ? `${parseLyricEditorLines(lyricsText).length} lines included` : "No lyrics — optional"}</dd></div></dl>
      <label className="rights-check">
        <input name="rightsDeclaration" type="checkbox" required disabled={pending || Boolean(submissionId)} />
        <span>I own or am authorized to submit this recording and any artwork I provide, and I agree to the review process.</span>
      </label>
      <label className="rights-check">
        <input name="offlinePermissionDeclaration" type="checkbox" disabled={pending || Boolean(submissionId)} />
        <span>I also have permission for NasheedLibrary to let listeners save this recording for offline listening. This is optional.</span>
      </label>

      </fieldset>
      <div className="upload-step-feedback" aria-live="polite">
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {pending && <div className="upload-progress-panel" aria-live="polite">
        <div className="upload-progress-heading"><span>{uploadStage === "preparing" ? "Preparing your private upload…" : uploadStage === "verifying" ? "Verifying the uploaded recording…" : "Uploading securely…"}</span><strong>{uploadStage === "uploading" ? `${uploadProgress}%` : <LoaderCircle className="is-spinning" size={16} />}</strong></div>
        <progress value={uploadStage === "uploading" ? uploadProgress : uploadStage === "verifying" ? 100 : 0} max="100" aria-label="Upload progress" />
        <span className="upload-progress-note">Your recording stays private during review.</span>
      </div>}
      </div>
      <div className="upload-step-actions">
      {step > 1 && <button className="button button-outline" type="button" disabled={pending} onClick={() => goToStep(step - 1)}>← Back</button>}
      {step < 3 ? <button className="button button-dark" type="submit">Continue <span aria-hidden="true">→</span></button> : <>
      {!submissionId ? (
        <button className="button button-dark auth-submit" type="submit" disabled={pending}>
          {pending ? <><LoaderCircle className="is-spinning" size={16} /> {uploadStage === "uploading" ? "Uploading…" : uploadStage === "verifying" ? "Verifying…" : "Preparing…"}</> : <><UploadCloud size={16} aria-hidden="true" /> Upload for review</>}
        </button>
      ) : message.includes("waiting for review") ? (
        <Link className="button button-dark auth-submit" href="/my-submissions">View my submissions</Link>
      ) : (
        <button className="button button-dark auth-submit" type="button" disabled={pending} onClick={retry}>
          {pending ? "Working…" : "Retry private upload"}
        </button>
      )}
      </>}
      </div>
      <p className="upload-private-note">Your audio stays private while the team reviews it.</p>
    </form>
  );
}

function uploadWithProgress(url: string, file: File, onProgress: (loadedBytes: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", file.type);
    request.upload.onprogress = (event) => onProgress(event.lengthComputable ? event.loaded : 0);
    request.onload = () => request.status >= 200 && request.status < 300
      ? resolve()
      : reject(new Error(`The ${file.type.startsWith("image/") ? "artwork" : "audio"} upload did not finish. Check the file and try again.`));
    request.onerror = () => reject(new Error(`The ${file.type.startsWith("image/") ? "artwork" : "audio"} upload did not finish. Check your connection and try again.`));
    request.onabort = () => reject(new Error("The upload was interrupted. Retry the private upload."));
    request.send(file);
  });
}

function LyricTimingTools({
  lyricsText,
  manualLineTimes,
  durationSeconds,
  currentTimeSeconds,
  onSetManualLineTimes,
  onSeek,
}: {
  lyricsText: string;
  manualLineTimes: Array<number | undefined>;
  durationSeconds: number;
  currentTimeSeconds: number;
  onSetManualLineTimes: (times: Array<number | undefined>) => void;
  onSeek: (seconds: number) => void;
}) {
  const [selectedLineIndex, setSelectedLineIndex] = useState(0);
  const lines = useMemo(() => parseLyricEditorLines(lyricsText), [lyricsText]);
  const estimates = useMemo(() => estimateLyricTimeline(lines.map((line) => ({ text: line.text, startMs: line.startMs })), durationSeconds * 1_000), [durationSeconds, lines]);
  if (!lines.length) return null;

  const selectedIndex = Math.min(selectedLineIndex, lines.length - 1);
  const selectedLine = lines[selectedIndex];
  let activeLineIndex = -1;
  for (let index = 0; index < lines.length; index += 1) {
    const lineTime = manualLineTimes[index] ?? lines[index].startMs ?? estimates[index]?.startMs;
    if (lineTime !== undefined && lineTime <= currentTimeSeconds * 1_000) activeLineIndex = index;
    else break;
  }
  const stampCurrentLine = () => {
    if (!selectedLine || durationSeconds <= 0) return;
    const updated = [...manualLineTimes];
    updated[selectedIndex] = Math.round(currentTimeSeconds * 1_000);
    onSetManualLineTimes(updated);
    const nextIndex = lines.findIndex((line, index) => index > selectedIndex
      && manualLineTimes[index] === undefined
      && line.startMs === undefined);
    if (nextIndex >= 0) setSelectedLineIndex(nextIndex);
  };

  return <section className="upload-lyric-timing" aria-label="Optional lyric timing editor">
    <div className="upload-lyric-timing-heading">
      <div><strong>Live lyric timing</strong><span>{durationSeconds > 0 ? "Automatic estimates are ready. For a closer match, capture only the line starts." : "Waiting for the recording duration before estimating line times."}</span></div>
      {manualLineTimes.some((time) => time !== undefined) && <button className="upload-lyric-reset" type="button" onClick={() => onSetManualLineTimes([])}><RotateCcw size={13} aria-hidden="true" /> Use estimates</button>}
    </div>
    <div className="upload-lyric-capture">
      <button className="upload-lyric-capture-button" type="button" onClick={stampCurrentLine} disabled={!selectedLine || durationSeconds <= 0} title="Capture this line's start at the current preview time. Press Enter repeatedly while audio plays.">
        <Clock3 size={16} aria-hidden="true" /> Capture current time for line {selectedIndex + 1}
      </button>
      <span>{formatLyricClock(currentTimeSeconds)} / {formatLyricClock(durationSeconds)} · press Enter repeatedly while listening</span>
    </div>
    <ol className="upload-lyric-timing-list" aria-label="Lyric lines and timing">
      {lines.map((line, index) => {
        const manuallyCaptured = manualLineTimes[index] !== undefined;
        const timeMs = manualLineTimes[index] ?? line.startMs ?? estimates[index]?.startMs;
        const source = manuallyCaptured ? "Manual" : line.startMs !== undefined ? "Entered" : "Auto estimate";
        const classes = [index === selectedIndex ? "is-selected" : "", index === activeLineIndex ? "is-current" : ""].filter(Boolean).join(" ");
        return <li key={`${index}-${line.text}`} className={classes || undefined} aria-current={index === activeLineIndex ? "time" : undefined}>
          <button type="button" onClick={() => { setSelectedLineIndex(index); if (timeMs !== undefined) onSeek(timeMs / 1_000); }} aria-label={`Select line ${index + 1}: ${line.text}`}>
            <span className="upload-lyric-time">{timeMs === undefined ? "--:--" : formatLyricClock(timeMs / 1_000)}</span>
            <span className="upload-lyric-line-text">{line.text}</span>
            <small>{source}</small>
          </button>
        </li>;
      })}
    </ol>
    <p className="upload-lyric-timing-footnote">One click per line; word glow is paced automatically between lines. Estimates use the text and track length, not speech recognition.</p>
  </section>;
}

function parseLyricEditorLines(value: string) {
  const lineTimestamp = /^\s*\[(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?\]\s*/u;
  const anyLineTimestamp = /\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\]/gu;
  const wordTimestamp = /<\d{1,3}:[0-5]\d(?:\.\d{1,3})?>/gu;
  return value.split(/\r?\n/u).flatMap((rawLine) => {
    const tag = rawLine.match(lineTimestamp);
    const text = rawLine.replace(anyLineTimestamp, "").replace(wordTimestamp, "").replace(/\s+/gu, " ").trim();
    if (!text) return [];
    const startMs = tag
      ? (Number(tag[1]) * 60 + Number(tag[2])) * 1_000 + Number((tag[3] ?? "0").padEnd(3, "0"))
      : undefined;
    return [{ text, startMs }];
  });
}

function serializeLyricsWithLineTimes(value: string, manualLineTimes: Array<number | undefined>) {
  const leadingTimestamp = /^\s*\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\]\s*/u;
  let lyricIndex = 0;
  return value.split(/\r?\n/u).map((rawLine) => {
    if (!rawLine.trim()) return rawLine;
    const existingTag = rawLine.match(/^\s*\[(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?\]/u);
    const existingMs = existingTag
      ? (Number(existingTag[1]) * 60 + Number(existingTag[2])) * 1_000 + Number((existingTag[3] ?? "0").padEnd(3, "0"))
      : undefined;
    const startMs = manualLineTimes[lyricIndex] ?? existingMs;
    lyricIndex += 1;
    if (startMs === undefined) return rawLine;
    const text = rawLine.replace(leadingTimestamp, "").trim();
    return `[${formatLrcTimestamp(startMs)}] ${text}`;
  }).join("\n");
}

function formatLyricClock(seconds: number) {
  const boundedSeconds = Math.max(0, seconds || 0);
  const wholeSeconds = Math.floor(boundedSeconds);
  const centiseconds = Math.floor((boundedSeconds - wholeSeconds) * 100);
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}

function formatLrcTimestamp(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1_000);
  const centiseconds = Math.floor((milliseconds % 1_000) / 10);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
