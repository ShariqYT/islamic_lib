"use client";
import { Checkbox } from "@/app/ui/checkbox";


import Image from "next/image";
import { languageTag } from "@/lib/i18n/language";
import { FileDropzone } from "@/app/ui/file-dropzone";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useI18n } from "@/app/ui/i18n";
import * as Accordion from "@radix-ui/react-accordion";
import { ArrowLeft, ArrowRight, AudioLines, CheckCircle2, ChevronDown, Clock3, Disc3, FileText, ImagePlus, Info, LoaderCircle, PartyPopper, RotateCcw, Sparkles, UploadCloud } from "lucide-react";
import { estimateLyricTimeline } from "@/lib/lyrics/auto-timing";
import { catalogLanguages } from "@/lib/validation/catalog";
import { showToast } from "@/app/ui/toast-viewport";
import { SelectField } from "@/app/ui/select";
import { UploadProgress, formatBytes, type UploadStage } from "@/app/(site)/upload/upload-progress";
import { InstrumentationSelect, MoodPicker } from "@/app/ui/sound-fields";
import { RecordingTypeSelect } from "@/app/ui/recording-type-select";
import { recordingTypeDetails, type RecordingType } from "@/lib/catalog/recording-type";
import { instrumentationDetails, isInstrumentation, moodDetails, type Mood } from "@/lib/catalog/sound";

type UploadLinks = { uploadUrl: string; artworkUploadUrl?: string };
type UploadStart = UploadLinks & { submissionId: string };

const translationLanguages = ["English", "Hindi", "Urdu", "Bengali", "Other"];
const stepTitles = ["The details", "Audio & artwork", "Review & submit"];

export function UploadForm() {
  const { t } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(1);
  const [summary, setSummary] = useState({ title: "", artist: "", language: "" });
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
  const [albumTitle, setAlbumTitle] = useState("");
  const [description, setDescription] = useState("");
  const [credits, setCredits] = useState("");
  const [lyricsText, setLyricsText] = useState("");
  const [translation, setTranslation] = useState("");
  const [translationLanguage, setTranslationLanguage] = useState("English");
  const [recordingType, setRecordingType] = useState<RecordingType>("NASHEED");
  const [instrumentation, setInstrumentation] = useState("");
  const [moods, setMoods] = useState<Mood[]>([]);
  const [openSections, setOpenSections] = useState<string[]>([]);
  const [manualLineTimes, setManualLineTimes] = useState<Array<number | undefined>>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedBytes, setUploadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [uploadStartedAt, setUploadStartedAt] = useState<number | null>(null);
  const [progressNow, setProgressNow] = useState(0);
  const [uploadStage, setUploadStage] = useState<UploadStage>("idle");
  const [completed, setCompleted] = useState(false);
  const audioPreviewRef = useRef("");
  const artworkPreviewRef = useRef("");
  const audioElementRef = useRef<HTMLAudioElement>(null);
  const locked = pending || Boolean(submissionId);
  const releaseDetailsCount = [albumTitle, description, credits].filter((value) => value.trim()).length;
  const lyricsDetailsCount = [lyricsText, translation].filter((value) => value.trim()).length;
  const soundDetailsCount = (instrumentation ? 1 : 0) + (moods.length ? 1 : 0);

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

  function resetOptionalDetails() {
    setAlbumTitle("");
    setDescription("");
    setCredits("");
    setLyricsText("");
    setTranslation("");
    setTranslationLanguage("English");
    setManualLineTimes([]);
    setOpenSections([]);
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
    const total = file.size + (artworkFile ? artworkFile.size : 0);
    setUploadStage("uploading");
    setUploadProgress(0);
    setUploadedBytes(0);
    setTotalBytes(total);
    const startedAt = Date.now();
    setUploadStartedAt(startedAt);
    setProgressNow(startedAt);
    let audioLoaded = 0;
    let artworkLoaded = 0;
    const updateProgress = () => {
      const loaded = audioLoaded + artworkLoaded;
      setUploadedBytes(loaded);
      setProgressNow(Date.now());
      setUploadProgress(total ? Math.min(100, Math.round((loaded / total) * 100)) : 0);
    };
    await Promise.all([
      uploadWithProgress(uploadLinks.uploadUrl, file, (loaded) => { audioLoaded = loaded; updateProgress(); }),
      ...(artworkFile && uploadLinks.artworkUploadUrl
        ? [uploadWithProgress(uploadLinks.artworkUploadUrl, artworkFile, (loaded) => { artworkLoaded = loaded; updateProgress(); })]
        : []),
    ]);
    setUploadedBytes(total);
    setUploadProgress(100);
    setUploadStage("verifying");
    setMessage("Checking the uploaded audio…");
    const completion = await fetch(`/api/submissions/${id}/complete`, { method: "POST" });
    const result: { error?: string } = await completion.json();
    if (!completion.ok) throw new Error(result.error ?? "The audio could not be verified.");
    setUploadStage("complete");
    const submittedKind = recordingTypeDetails[recordingType].label.toLowerCase();
    const submittedMessage = `Your ${submittedKind} is safely stored and waiting for review.`;
    setMessage(submittedMessage);
    setCompleted(true);
    showToast("Submitted for review", "success", { description: submittedMessage });
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setError("Choose an audio file to continue.");
      setStep(2);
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
          albumTitle: albumTitle.trim() || undefined,
          language: form.get("language"),
          description: description.trim() || undefined,
          credits: credits.trim() || undefined,
          lyrics: serializeLyricsWithLineTimes(lyricsText, manualLineTimes) || undefined,
          translation: translation.trim() || undefined,
          translationLanguage: translationLanguage || undefined,
          recordingType,
          instrumentation: instrumentation || undefined,
          moods,
          rightsDeclaration: form.get("rightsDeclaration") === "on",
          offlinePermissionDeclaration: form.get("offlinePermissionDeclaration") === "on",
          downloadPermissionDeclaration: form.get("downloadPermissionDeclaration") === "on",
          audio: { filename: file.name, contentType: file.type, sizeBytes: file.size },
          artwork: artworkFile ? { filename: artworkFile.name, contentType: artworkFile.type, sizeBytes: artworkFile.size } : undefined,
        }),
      });
      const result: UploadStart & { error?: string } = await response.json();
      if (!response.ok || !result.submissionId || !result.uploadUrl) throw new Error(result.error ?? "Could not start this submission.");
      if (artworkFile && !result.artworkUploadUrl) throw new Error("Could not prepare a private artwork upload.");
      setSubmissionId(result.submissionId);
      await uploadAndSubmit(result.submissionId, result);
    } catch (uploadError) {
      setMessage("");
      setUploadStage("idle");
      const text = uploadError instanceof Error ? uploadError.message : "Could not upload this audio.";
      setError(text);
      showToast(text, "error", { description: "Your details are kept so you can retry." });
    } finally {
      setPending(false);
    }
  }

  async function retry() {
    if (!submissionId) return;
    setPending(true);
    setError("");
    setMessage("Retrying the private upload…");
    try {
      await uploadAndSubmit(submissionId);
    } catch (uploadError) {
      setMessage("");
      setUploadStage("idle");
      const text = uploadError instanceof Error ? uploadError.message : "Could not resume this upload.";
      setError(text);
      showToast(text, "error");
    } finally {
      setPending(false);
    }
  }

  function startAnother() {
    formRef.current?.reset();
    resetOptionalDetails();
    selectAudioFile(null);
    selectArtworkFile(null);
    setSubmissionId(null);
    setCompleted(false);
    setMessage("");
    setError("");
    setUploadStage("idle");
    setUploadProgress(0);
    setSummary({ title: "", artist: "", language: "" });
    setRecordingType("NASHEED");
    setStep(1);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("#upload-title")?.focus());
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
      if (index === 2 && !file) {
        setStep(2);
        setError("Choose an audio file to continue.");
        return false;
      }
    }
    return true;
  }

  function goToStep(target: number) {
    if (pending || completed || (target > step && !validateSteps(target - 1))) return;
    if (target > 2 && ((file && file.size > 100 * 1024 * 1024) || (artworkFile && artworkFile.size > 5 * 1024 * 1024))) {
      setError("Choose audio up to 100 MB and artwork up to 5 MB.");
      setStep(2);
      return;
    }
    const data = new FormData(formRef.current!);
    setSummary({
      title: String(data.get("title") ?? ""),
      artist: String(data.get("artistName") ?? ""),
      language: String(data.get("language") ?? ""),
    });
    setError("");
    setStep(target);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[data-upload-step="${target}"] legend`)?.focus());
  }

  function submitStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) { goToStep(step + 1); return; }
    if (validateSteps(3)) void start(event);
  }

  if (completed) {
    return (
      <div className="upload-success" role="status">
        <span className="upload-success-icon" aria-hidden="true"><PartyPopper size={30} /></span>
        <h2>Submitted for review</h2>
        <p>“{summary.title || "Your recording"}” is safely stored and private. We’ll notify you as soon as a reviewer makes a decision.</p>
        <UploadProgress stage="complete" progress={100} uploadedBytes={totalBytes} totalBytes={totalBytes} startedAt={null} now={0} />
        <div className="upload-success-actions">
          <Link className="ui-btn" href="/my-submissions">View my submissions <ArrowRight size={16} aria-hidden="true" /></Link>
          <button className="ui-btn ui-btn-secondary" type="button" onClick={startAnother}><UploadCloud size={16} aria-hidden="true" /> Submit another recording</button>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} className="upload-form" onSubmit={submitStep} noValidate>
      <nav className="upload-stepper" aria-label="Submission steps">
        {stepTitles.map((title, index) => {
          const number = index + 1;
          const state = step > number ? "done" : step === number ? "current" : "upcoming";
          return (
            <button key={title} type="button" data-state={state} aria-current={state === "current" ? "step" : undefined} onClick={() => goToStep(number)} disabled={pending}>
              <span className="upload-stepper-dot">{state === "done" ? <CheckCircle2 size={16} aria-hidden="true" /> : `0${number}`}</span>
              <span className="upload-stepper-copy"><small>Step {number}</small><strong>{title}</strong></span>
            </button>
          );
        })}
      </nav>

      <fieldset className="upload-step" data-upload-step="1" hidden={step !== 1}>
        <legend tabIndex={-1}>Start with the story.</legend>
        <p className="upload-step-intro">Tell listeners what they’re hearing. Only the title, artist, and language are required — everything else is optional.</p>
        <div className="upload-required-grid">
          <div className="ui-field">
            <span className="ui-label" id="upload-recording-type-label">{t.search.recordingType} <small>Required</small></span>
            <RecordingTypeSelect id="upload-recording-type" labelledBy="upload-recording-type-label" value={recordingType} onChange={setRecordingType} disabled={locked} />
            {recordingType === "NAAT" ? <div className="ui-alert naat-policy-note" data-tone="warning" role="note"><Info size={16} aria-hidden="true" /><div><strong>{t.explore.naatGuideline}</strong><p>{t.explore.naatPolicy} {t.explore.naatPolicyUpload}</p></div></div> : null}
          </div>
          <div className="ui-field upload-field-wide">
            <label className="ui-label" htmlFor="upload-title">Recording title <small>Required</small></label>
            <input id="upload-title" className="ui-input" name="title" required maxLength={180} disabled={locked} placeholder="For example, Tala’al Badru Alayna" />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor="upload-artist">Artist name <small>Required</small></label>
            <input id="upload-artist" className="ui-input" name="artistName" required maxLength={120} disabled={locked} placeholder="Who performs it?" />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor="upload-language">Language <small>Required</small></label>
            <SelectField id="upload-language" name="language" defaultValue="Arabic" disabled={locked} options={catalogLanguages.map((language) => ({ value: language, label: language }))} />
          </div>
        </div>

        <div className="upload-optional">
          <div className="upload-optional-heading">
            <strong>Optional details</strong>
            <span>Add more context now, or skip ahead — reviewers can help refine metadata.</span>
          </div>
          <Accordion.Root className="ui-accordion" type="multiple" value={openSections} onValueChange={setOpenSections}>
            <Accordion.Item className="ui-accordion-item" value="release">
              <Accordion.Header className="ui-accordion-header">
                <Accordion.Trigger className="ui-accordion-trigger">
                  <span className="ui-accordion-icon" aria-hidden="true"><Disc3 size={18} /></span>
                  <span className="ui-accordion-copy"><strong>Release details</strong><small>Album, description, and credits</small></span>
                  <span className="ui-accordion-meta" data-filled={releaseDetailsCount > 0 ? "true" : undefined}>{releaseDetailsCount ? `${releaseDetailsCount} of 3 added` : "Optional"}</span>
                  <ChevronDown className="ui-accordion-chevron" size={18} aria-hidden="true" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="ui-accordion-content">
                <div className="ui-accordion-body">
                  <div className="ui-field">
                    <label className="ui-label" htmlFor="upload-album">Album <small>Optional</small></label>
                    <input id="upload-album" className="ui-input" maxLength={180} value={albumTitle} onChange={(event) => setAlbumTitle(event.currentTarget.value)} disabled={locked} placeholder="Leave empty for a single release" />
                  </div>
                  <div className="ui-field">
                    <label className="ui-label" htmlFor="upload-description">Description <small>{description.length.toLocaleString("en")} / 4,000</small></label>
                    <textarea id="upload-description" className="ui-textarea" dir="auto" maxLength={4_000} rows={3} value={description} onChange={(event) => setDescription(event.currentTarget.value)} disabled={locked} placeholder="The story, occasion, or meaning behind the recording" />
                  </div>
                  <div className="ui-field">
                    <label className="ui-label" htmlFor="upload-credits">Credits <small>Optional</small></label>
                    <textarea id="upload-credits" className="ui-textarea" dir="auto" maxLength={2_000} rows={2} value={credits} onChange={(event) => setCredits(event.currentTarget.value)} placeholder="Composer, lyricist, performers, production…" disabled={locked} />
                  </div>
                </div>
              </Accordion.Content>
            </Accordion.Item>
            <Accordion.Item className="ui-accordion-item" value="lyrics">
              <Accordion.Header className="ui-accordion-header">
                <Accordion.Trigger className="ui-accordion-trigger">
                  <span className="ui-accordion-icon" aria-hidden="true"><FileText size={18} /></span>
                  <span className="ui-accordion-copy"><strong>Lyrics &amp; translation</strong><small>Shown with live timing in the player after approval</small></span>
                  <span className="ui-accordion-meta" data-filled={lyricsDetailsCount > 0 ? "true" : undefined}>{lyricsDetailsCount ? `${lyricsDetailsCount} of 2 added` : "Optional"}</span>
                  <ChevronDown className="ui-accordion-chevron" size={18} aria-hidden="true" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="ui-accordion-content">
                <div className="ui-accordion-body">
                  <div className="ui-field">
                    <label className="ui-label" htmlFor="upload-lyrics">Lyrics <small>{parseLyricEditorLines(lyricsText).length} lines</small></label>
                    <textarea id="upload-lyrics" className="ui-textarea" dir="auto" lang={languageTag(summary.language)} maxLength={20_000} rows={6} value={lyricsText} onChange={(event) => { setLyricsText(event.currentTarget.value); setManualLineTimes([]); }} placeholder="Write or paste the lyrics, one line at a time." disabled={locked} />
                    <p className="ui-hint">No timestamps required. Live lyric timing is estimated from the recording length, and you can capture line starts in the audio preview on the next step.</p>
                  </div>
                  <div className="ui-field">
                    <label className="ui-label" htmlFor="upload-translation">Translation <small>Optional</small></label>
                    <textarea id="upload-translation" className="ui-textarea" dir="auto" lang={languageTag(translationLanguage)} maxLength={20_000} rows={4} value={translation} onChange={(event) => setTranslation(event.currentTarget.value)} disabled={locked} placeholder="A verified translation, line by line" />
                  </div>
                  <div className="ui-field upload-field-narrow">
                    <label className="ui-label" htmlFor="upload-translation-language">Translation language</label>
                    <SelectField id="upload-translation-language" value={translationLanguage} onValueChange={setTranslationLanguage} disabled={locked} options={translationLanguages.map((language) => ({ value: language, label: language }))} />
                    <p className="ui-hint">Only provide a translation you can verify. Machine translations can miss cultural and devotional meaning.</p>
                  </div>
                </div>
              </Accordion.Content>
            </Accordion.Item>
            <Accordion.Item className="ui-accordion-item" value="sound">
              <Accordion.Header className="ui-accordion-header">
                <Accordion.Trigger className="ui-accordion-trigger">
                  <span className="ui-accordion-icon" aria-hidden="true"><Sparkles size={18} /></span>
                  <span className="ui-accordion-copy"><strong>Sound &amp; mood</strong><small>Vocals only or with instruments, and the stations it belongs in</small></span>
                  <span className="ui-accordion-meta" data-filled={soundDetailsCount > 0 ? "true" : undefined}>{soundDetailsCount ? `${soundDetailsCount} of 2 added` : "Optional"}</span>
                  <ChevronDown className="ui-accordion-chevron" size={18} aria-hidden="true" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="ui-accordion-content">
                <div className="ui-accordion-body">
                  <div className="ui-field upload-field-narrow">
                    <label className="ui-label" id="upload-instrumentation-label">Performance <small>Optional</small></label>
                    <InstrumentationSelect labelledBy="upload-instrumentation-label" value={instrumentation} onChange={setInstrumentation} disabled={locked} />
                    <p className="ui-hint">Many listeners look for voice-only nasheeds — this powers the “Vocals only” filter.</p>
                  </div>
                  <div className="ui-field">
                    <span className="ui-label" id="upload-moods-label">Mood &amp; occasion <small>Up to 4</small></span>
                    <MoodPicker labelledBy="upload-moods-label" value={moods} onChange={setMoods} disabled={locked} />
                    <p className="ui-hint">Moods place the recording in stations like Calm or Sleep; Ramadan and Eid add it to those collections. Reviewers can adjust them.</p>
                  </div>
                </div>
              </Accordion.Content>
            </Accordion.Item>
          </Accordion.Root>
        </div>
      </fieldset>

      <fieldset className="upload-step" data-upload-step="2" hidden={step !== 2}>
        <legend tabIndex={-1}>Make it sound like you.</legend>
        <p className="upload-step-intro">Add your original recording, preview it, and choose optional cover artwork.</p>
        <div className="ui-field">
          <label className="ui-label" htmlFor="upload-audio">Audio file <small>Required</small></label>
          <FileDropzone id="upload-audio" name="audio" kind="audio" file={file} required accept=".aac,.flac,.m4a,.mp3,.mp4,.oga,.ogg,.opus,.wav,.webm" disabled={locked} onSelect={selectAudioFile} />
          <p className="ui-hint">MP3, AAC, FLAC, MP4/M4A, Ogg, WAV, or WebM · up to 100 MB</p>
        </div>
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
        <div className="ui-field">
          <label className="ui-label" htmlFor="upload-artwork">Cover artwork <small>Optional</small></label>
          <FileDropzone id="upload-artwork" name="artwork" kind="artwork" file={artworkFile} accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={locked} onSelect={selectArtworkFile} onClear={() => selectArtworkFile(null)} />
          <p className="ui-hint">JPEG, PNG, or WebP · up to 5 MB · kept private until approval</p>
        </div>
        {artworkPreviewUrl && <figure className="upload-artwork-preview"><Image src={artworkPreviewUrl} alt="Selected cover artwork preview" width={176} height={176} unoptimized /><figcaption><ImagePlus size={14} aria-hidden="true" /> Cover preview <span>{artworkFile ? formatBytes(artworkFile.size) : ""}</span></figcaption></figure>}
        <p className="upload-lyrics-sync-hint">Automatic timing is an estimate based on lyric length and the verified audio duration; it does not recognize words in the recording. You can tighten it by capturing the start of each line in the preview. Word highlighting is paced automatically between lines, so you never need to timestamp every word.</p>
      </fieldset>

      <fieldset className="upload-step" data-upload-step="3" hidden={step !== 3}>
        <legend tabIndex={-1}>One last look.</legend>
        <p className="upload-step-intro">Make sure the details are right and confirm your permission to share.</p>
        <dl className="upload-review-summary">
          <div><dt>{t.search.recordingType}</dt><dd>{recordingType === "NAAT" ? t.search.naat : t.search.nasheed}</dd></div>
          <div><dt>Recording</dt><dd>{summary.title || "Untitled recording"}</dd></div>
          <div><dt>Artist</dt><dd>{summary.artist || "—"}</dd></div>
          <div><dt>Album</dt><dd>{albumTitle.trim() || "Single release"}</dd></div>
          <div><dt>Language</dt><dd>{summary.language || "—"}</dd></div>
          <div><dt>Audio</dt><dd>{file ? `${file.name} (${formatBytes(file.size)}${audioDuration !== null ? ` · ${formatDuration(audioDuration)}` : ""})` : "No audio selected"}</dd></div>
          <div><dt>Artwork</dt><dd>{artworkFile ? `${artworkFile.name} (${formatBytes(artworkFile.size)})` : "No artwork — optional"}</dd></div>
          <div><dt>Lyrics</dt><dd>{lyricsText.trim() ? `${parseLyricEditorLines(lyricsText).length} lines included` : "No lyrics — optional"}</dd></div>
          <div><dt>Translation</dt><dd>{translation.trim() ? `${translationLanguage} translation included` : "No translation — optional"}</dd></div>
          <div><dt>Sound &amp; mood</dt><dd>{[isInstrumentation(instrumentation) ? instrumentationDetails[instrumentation].label : "", moods.map((mood) => moodDetails[mood].label).join(", ")].filter(Boolean).join(" · ") || "Not specified — optional"}</dd></div>
        </dl>
        <label className="ui-checkbox upload-rights">
          <Checkbox name="rightsDeclaration"  required disabled={locked} />
          <span>I own or am authorized to submit this recording and any artwork I provide, and I agree to the review process.</span>
        </label>
        <label className="ui-checkbox upload-rights">
          <Checkbox name="offlinePermissionDeclaration"  disabled={locked} />
          <span>I also have permission for IslamicLib to let listeners save this recording for offline listening. This is optional.</span>
        </label>
        <label className="ui-checkbox upload-rights">
          <Checkbox name="downloadPermissionDeclaration"  disabled={locked} />
          <span>Allow signed-in listeners to download this recording as an audio file to their device. Only tick this if you hold the rights to share copies. This is optional.</span>
        </label>
      </fieldset>

      <div className="upload-step-feedback" aria-live="polite">
        {error && <div className="ui-alert" data-tone="danger" role="alert"><RotateCcw size={17} aria-hidden="true" /><div><strong>Something needs attention</strong><p>{error}</p></div></div>}
        {pending && uploadStage !== "idle" && uploadStage !== "complete" ? (
          <UploadProgress stage={uploadStage} progress={uploadProgress} uploadedBytes={uploadedBytes} totalBytes={totalBytes} startedAt={uploadStartedAt} now={progressNow} />
        ) : message && !error ? <p className="form-message form-success" role="status">{message}</p> : null}
      </div>
      <div className="upload-step-actions">
        {step > 1 && <button className="ui-btn ui-btn-secondary" type="button" disabled={pending} onClick={() => goToStep(step - 1)}><ArrowLeft size={16} aria-hidden="true" /> Back</button>}
        {step < 3 ? <button className="ui-btn" type="submit">Continue <ArrowRight size={16} aria-hidden="true" /></button> : <>
          {!submissionId ? (
            <button className="ui-btn ui-btn-lg" type="submit" disabled={pending}>
              {pending ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> {uploadStage === "uploading" ? `Uploading ${uploadProgress}%` : uploadStage === "verifying" ? "Verifying…" : "Preparing…"}</> : <><UploadCloud size={17} aria-hidden="true" /> Upload for review</>}
            </button>
          ) : (
            <button className="ui-btn ui-btn-lg" type="button" disabled={pending} onClick={retry}>
              {pending ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Working…</> : <><RotateCcw size={16} aria-hidden="true" /> Retry private upload</>}
            </button>
          )}
        </>}
      </div>
      <p className="upload-private-note"><Clock3 size={14} aria-hidden="true" /> Your audio stays private while the team reviews it.</p>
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

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
