"use client";
import { useEffect, useRef, useState } from "react";
import { catalogLanguages } from "@/lib/validation/catalog";
import { moodValues } from "@/lib/catalog/sound";
import { SelectField } from "@/app/ui/select";
import { Checkbox } from "@/app/ui/checkbox";
import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { showToast } from "@/app/ui/toast-viewport";
import { loadDraft, saveDraft } from "./draft-store";
import { packFile, unpackFile, type SavedFile } from "./draft-files";
import { audioTypes, validateRecording } from "./validation";
import { unfinishedRows } from "./batch-policy";
import { AudioPreview, ArtworkPreview } from "./media-preview";
import { parseLyricEditorLines, serializeLyricsWithWordTimes, lyricWordCaptureProgress, type LyricWordTimes } from "@/lib/lyrics/editor";

type Row = { id: string; file: File; title: string; artist: string; album: string; language: string; lyrics: string; lyricLineTimes?: Array<number | undefined>; lyricWordTimes?: LyricWordTimes; translation: string; translationLanguage: string; transliteration: string; moods: string[]; credits: string; description: string; type: string; instrumentation: string; artwork?: File; note: string; submissionId?: string; uploaded?: boolean; offlinePermission?: boolean; downloadPermission?: boolean; state: "ready" | "working" | "failed" | "published" };

type SavedRow = Omit<Row, "file" | "artwork"> & { file: SavedFile; artwork?: SavedFile };

async function post(url: string, body: object) {
  let response: Response;
  try { response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw new Error("Could not reach the website. Check your connection and retry this item."); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status}).`) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data;
}

async function uploadFile(url: string, file: File, contentType: string, label: string) {
  try { return await fetch(url, { method: "PUT", headers: { "Content-Type": contentType }, body: file }); }
  catch { throw new Error(`${label} could not reach storage. Check your connection and the storage bucket's CORS settings for this site origin, then retry.`); }
}

async function removeSubmission(id: string) {
  const response = await fetch(`/api/submissions/${id}`, { method: "DELETE" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Could not withdraw this submission.") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data;
}

export function BulkUpload({ userId, mode = "admin" }: { userId: string; mode?: "admin" | "creator" }) {
  const creator = mode === "creator";
  const [rows, setRows] = useState<Row[]>([]);
  const [step, setStep] = useState(1);
  const [visitedAudioStep, setVisitedAudioStep] = useState(false);
  function changeStep(next: number) { if (next === 2) setVisitedAudioStep(true); setStep(next); }
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [rights, setRights] = useState(false);
  const [offline, setOffline] = useState(false);
  const [downloads, setDownloads] = useState(false);
  const [defaultLanguage, setDefaultLanguage] = useState("");
  const rowsRef = useRef<Row[]>([]);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const [loadingDraft, setLoadingDraft] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const pendingWrites = useRef(0);
  const pendingBatch = useRef<{ snapshot: SavedRow[]; waiters: Array<{ resolve: () => void; reject: (error: unknown) => void }> } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [storageError, setStorageError] = useState("");
  const draftKey = `${mode}:${userId}`;
  useEffect(() => {
    let active = true;
    void loadDraft<SavedRow[]>(draftKey).then(async saved => {
      if (!active) return;
      const unfinished = Array.isArray(saved) ? unfinishedRows(saved) : [];
      if (Array.isArray(saved) && unfinished.length !== saved.length) await saveDraft(draftKey, unfinished);
      if (!active) return;
      const restored: Row[] = unfinished.map(row => ({ ...row, file: unpackFile(row.file), artwork: row.artwork ? unpackFile(row.artwork) : undefined, ...(row.state === "working" ? { state: "failed" as const, note: "Upload interrupted. Retry to check its server status." } : {}) }));
      rowsRef.current = restored;
      setRows(restored);
    }).catch(() => { if (active) { setLoadFailed(true); setStorageError("Unable to open local draft storage. Reload this page before making changes or publishing."); } })
      .finally(() => { if (active) setLoadingDraft(false); });
    return () => { active = false; };
  }, [draftKey]);
  function flushDraft() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const batch = pendingBatch.current;
    if (!batch) return;
    pendingBatch.current = null;
    const task = writes.current.catch(() => {}).then(() => saveDraft(draftKey, batch.snapshot));
    writes.current = task;
    void task.then(() => {
      setStorageError("");
      batch.waiters.forEach(waiter => waiter.resolve());
    }, error => {
      setStorageError("Could not save this batch locally. Check browser storage space and retry before publishing.");
      batch.waiters.forEach(waiter => waiter.reject(error));
    }).finally(() => { pendingWrites.current -= 1;  });
  }
  function storeRows(next: Row[], immediate = false) {
    rowsRef.current = next;
    setRows(next);
    const snapshot: SavedRow[] = next.map(row => ({ ...row, file: packFile(row.file), artwork: row.artwork ? packFile(row.artwork) : undefined }));
    if (!pendingBatch.current) {
      pendingBatch.current = { snapshot, waiters: [] };
      pendingWrites.current += 1;
    } else pendingBatch.current.snapshot = snapshot;
    const result = new Promise<void>((resolve, reject) => pendingBatch.current!.waiters.push({ resolve, reject }));
    // Most edits are fire-and-forget; checkpoint callers still receive the failure.
    void result.catch(() => {});
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (immediate) flushDraft();
    else saveTimer.current = setTimeout(flushDraft, 250);
    return result;
  }
  function checkpoint() { return storeRows(rowsRef.current, true); }
  useEffect(() => {
    const onUnload = (event: BeforeUnloadEvent) => { if (pendingWrites.current || rowsRef.current.some(row => row.submissionId && row.state !== "published")) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);
  function update(id: string, patch: Partial<Row>) { return storeRows(rowsRef.current.map(row => row.id === id ? { ...row, ...patch } : row)); }
  async function addFiles(files: File[]) {
    if (!files.length) return;
    setReading(true);
    try {
      const { parseBlob } = await import("music-metadata");
      for (const file of files) {
        let tags: Awaited<ReturnType<typeof parseBlob>>["common"] | undefined;
        let note = "";
        try { tags = (await parseBlob(file, { skipCovers: false })).common; } catch { note = "Could not read embedded tags; enter details manually."; }
        const picture = tags?.picture?.find(p => ["image/jpeg", "image/png", "image/webp"].includes(p.format) && p.data.byteLength <= 5 * 1024 * 1024);
        const ext = picture?.format === "image/png" ? "png" : picture?.format === "image/webp" ? "webp" : "jpg";
        const artwork = picture ? new File([new Uint8Array(picture.data)], `cover.${ext}`, { type: picture.format }) : undefined;
        void storeRows([...rowsRef.current, { id: crypto.randomUUID(), file, title: tags?.title ?? "", artist: tags?.artist ?? "", album: tags?.album ?? "", language: "", lyrics: tags?.lyrics?.find(item => item.text)?.text ?? "", translation: "", translationLanguage: "", transliteration: "", moods: [], credits: "", description: "", type: "NASHEED", instrumentation: "", artwork, note, state: "ready" }]);
      }
    } finally { setReading(false); }
  }
  async function finishPublished(row: Row) {
    // First checkpoint the confirmed outcome, so an interrupted cleanup never duplicates an upload.
    await update(row.id, { state: "published", note: creator ? "Submitted for review." : "Published to the catalog." });
    await storeRows(rowsRef.current.filter(item => item.id !== row.id), true);
    showToast(creator ? "Submitted for review" : "Published to the catalog", "success", { description: row.title });
  }
  async function publish(onlyId?: string) {
    if (!rights || busy || reading || loadingDraft || loadFailed) return;
    setBusy(true);
    const emailBatchId = creator ? Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("") : undefined;
    try {
      await checkpoint();
      const initial = rowsRef.current;
      for (const row of initial) {
        if (row.state === "published" || (onlyId && row.id !== onlyId)) continue;
        const language = row.language || defaultLanguage;
        const contentType = audioTypes[row.file.name.split(".").pop()?.toLowerCase() ?? ""];
        const issues = validateRecording(row, defaultLanguage, initial);
        if (issues.length) {
          void update(row.id, { state: "failed", note: `Please fix: ${issues.join(" ")}` });
          continue;
        }
        void update(row.id, { state: "working", note: "Checking upload status…" });
        try {
          const id = row.submissionId ?? Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");
          // Persist the stable identifier before any server request: a lost response can be retried safely.
          await update(row.id, { submissionId: id, language, offlinePermission: row.offlinePermission ?? offline, downloadPermission: row.downloadPermission ?? downloads });
          const created = await post(creator ? "/api/creator/bulk-upload" : "/api/admin/bulk-upload", { submissionId: id, title: row.title, artistName: row.artist, albumTitle: row.album, language, lyrics: serializeLyricsWithWordTimes(row.lyrics, row.lyricLineTimes ?? [], row.lyricWordTimes ?? []), translation: row.translation, ...(row.translationLanguage ? { translationLanguage: row.translationLanguage } : {}), transliteration: row.transliteration, credits: row.credits, description: row.description, recordingType: row.type, ...(row.instrumentation ? { instrumentation: row.instrumentation } : {}), moods: row.moods, rightsDeclaration: true, offlinePermissionDeclaration: row.offlinePermission ?? offline, downloadPermissionDeclaration: row.downloadPermission ?? downloads, audio: { filename: row.file.name, contentType, sizeBytes: row.file.size }, ...(row.artwork ? { artwork: { filename: row.artwork.name, contentType: row.artwork.type, sizeBytes: row.artwork.size } } : {}) });
          if ((creator && created.status && !["UPLOADING", "DRAFT"].includes(created.status)) || (!creator && created.status === "APPROVED" && created.trackId)) {
            await finishPublished(row);
            continue;
          }
          if (created.status && !["UPLOADING", "PENDING", "IN_REVIEW"].includes(created.status)) throw new Error("This upload cannot be resumed. Check its status in submissions.");
          if (!created.status || created.status === "UPLOADING") {
            const links = created.uploadUrl ? created : creator ? await post(`/api/submissions/${id}/upload-url`, {}) : await post(`/api/admin/bulk-upload/${id}`, { action: "refresh" });
            if (!links.uploadUrl) throw new Error("The upload URL is unavailable.");
            const upload = await uploadFile(links.uploadUrl, row.file, contentType, "Audio");
            if (!upload.ok) throw new Error("Audio upload failed. Retry this item.");
            if (row.artwork) {
              if (!links.artworkUploadUrl) throw new Error("Artwork upload URL is unavailable.");
              const artUpload = await uploadFile(links.artworkUploadUrl, row.artwork, row.artwork.type, "Artwork");
              if (!artUpload.ok) throw new Error("Artwork upload failed. Retry this item.");
            }
          }
          await update(row.id, { uploaded: true, note: creator ? "Verifying and submitting…" : "Verifying and publishing…" });
          if (creator) await post(`/api/submissions/${id}/complete`, { emailBatchId });
          else await post(`/api/admin/bulk-upload/${id}`, { action: "publish" });
          await finishPublished(row);
        } catch (error) {
          const current = rowsRef.current.find(item => item.id === row.id);
          if (current && current.state !== "published") void update(row.id, { state: "failed", note: error instanceof Error ? error.message : "Upload failed." });
        }
      }
    } catch { /* The storage error is displayed; never start without a saved checkpoint. */ } finally {
      if (emailBatchId) {
        try { await post("/api/notifications/bulk-finalize", { batchId: emailBatchId, type: "submission" }); }
        catch { showToast("Batch emails remain queued", "warning", { description: "Your uploads were not affected. A reviewer must process eligible queued emails; automatic maintenance is disabled." }); }
      }
      setBusy(false);
    }
  }
  async function cancelRow(row: Row) {
    if (!row.submissionId || busy) return;
    if (!await confirmAction({ title: "Withdraw this upload?", description: creator ? "Its details will be unlocked and uploaded files removed where possible. Submissions already in review cannot be withdrawn here." : "Its details will be unlocked and uploaded files removed where possible. Published tracks cannot be withdrawn here.", confirmLabel: "Withdraw upload", tone: "danger" })) return;
    setBusy(true);
    try {
      const result = creator ? await removeSubmission(row.submissionId) : await post(`/api/admin/bulk-upload/${row.submissionId}`, { action: "cancel" });
      update(row.id, { submissionId: undefined, uploaded: false, offlinePermission: undefined, downloadPermission: undefined, state: "ready", note: result.cleanupFailures ? "Upload withdrawn, but some stored files could not be cleaned up. Contact an administrator." : "Upload withdrawn. Correct the details or files before trying again." });
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 404) {
        void update(row.id, { submissionId: undefined, uploaded: false, offlinePermission: undefined, downloadPermission: undefined, state: "ready", note: "No unfinished upload was found. Check your submissions before starting again." });
      } else {
        void update(row.id, { state: "failed", note: error instanceof Error ? error.message : "Could not withdraw this upload. Check its status before retrying." });
      }
    } finally { setBusy(false); }
  }
  const stepTitles = ["The details", "Audio & artwork", creator ? "Review & submit" : "Review & publish"];
  return <section className="bulk-upload" aria-label="Bulk recording upload">
    <nav className="upload-stepper bulk-stepper" aria-label="Bulk upload steps">
      {stepTitles.map((title, index) => {
        const number = index + 1;
        const state = step > number ? "done" : step === number ? "current" : "upcoming";
        return <button key={title} type="button" data-state={state} aria-current={state === "current" ? "step" : undefined} disabled={busy || reading || loadingDraft || loadFailed || (number > 1 && rows.length === 0)} onClick={() => changeStep(number)}><span className="upload-stepper-dot">{`0${number}`}</span><span className="upload-stepper-copy"><small>Step {number}</small><strong>{title}</strong></span></button>;
      })}
    </nav>
    {loadingDraft && <p role="status">Loading saved batch…</p>}
    {storageError && <p className="bulk-alert" role="alert">{storageError}</p>}

    {step === 1 && <>
      <div className="bulk-intro"><div><h2>Start with the details</h2><p>{creator ? "Choose recordings and review their details before submitting each one for review." : "Choose recordings and review their details before publishing to the catalog."}</p><p className="bulk-help">Your unfinished batch is saved in this browser, subject to available storage. Use one tab and confirm rights again after returning.</p><p className="bulk-help">AAC, FLAC, M4A, MP4, MP3, OGG, OGA, OPUS, WAV or WEBM · 8 KB–100 MB each.</p></div>
        <label className="ui-btn ui-btn-secondary bulk-file-button">{reading ? "Reading tags…" : "+ Choose audio files"}<input type="file" multiple accept=".aac,.flac,.m4a,.mp4,.mp3,.ogg,.oga,.opus,.wav,.webm" hidden disabled={busy || reading || loadingDraft || loadFailed} onChange={e => { void addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} /></label>
      </div>
      <div className="bulk-settings bulk-default-settings"><div className="bulk-default"><span className="bulk-label">Default recording language</span><span className="bulk-help">Used when a recording has no language selected.</span><SelectField aria-label="Default recording language" value={defaultLanguage} disabled={busy} onValueChange={setDefaultLanguage} options={[{ value: "", label: "Choose language" }, ...catalogLanguages.map(l => ({ value: l, label: l }))]} /></div></div>
      <div className="bulk-list-heading"><div><h2>Recording details</h2><p>{rows.length} in this batch · title, artist and language are required · scroll inside the list</p></div></div>
      {!rows.length && !loadingDraft && <div className="bulk-empty">No recordings added yet. Choose audio files to get started.</div>}
      <div className="bulk-rows" role="region" aria-label="Scrollable recording list" tabIndex={0}>{rows.map((row, index) => <article className="bulk-card" key={row.id}>
        <div className="bulk-card-header"><div><span className="bulk-help">RECORDING {index + 1}</span><h3 title={row.file.name}>{row.file.name}</h3><span className="bulk-help">{(row.file.size / (1024 * 1024)).toFixed(2)} MB</span></div><span className={`bulk-status bulk-status-${row.state}`}>{row.state}</span></div>
        {row.note && <p className={row.state === "failed" ? "bulk-alert" : "bulk-notice"} role="status">{row.note}</p>}
        {row.submissionId && row.state !== "published" && <p className="bulk-help">Details are locked to prevent duplicate uploads. Retry or withdraw this item in the review step.</p>}
        <fieldset className="bulk-fields" disabled={busy || !!row.submissionId || row.state === "published"}>
          <div className="bulk-grid">
            <label className="bulk-field">Recording type<SelectField aria-label={`Recording type for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.type} onValueChange={value => update(row.id, { type: value })} options={[{ value: "NASHEED", label: "Nasheed" }, { value: "NAAT", label: "Naat" }]} /></label>
            {([ ["title", "Recording title (required)", 180], ["artist", "Artist name (required)", 120] ] as const).map(([key,label,max]) => <label className="bulk-field" key={key}>{label}<input className="ui-input" maxLength={max} value={row[key]} onChange={e => update(row.id, { [key]: e.target.value })} /></label>)}
            <label className="bulk-field">Language (required)<SelectField aria-label={`Language for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.language} onValueChange={value => update(row.id, { language: value })} options={[{ value: "", label: "Use default" }, ...catalogLanguages.map(l => ({ value: l, label: l }))]} /></label>
          </div>
          <div className="upload-optional-heading"><strong>Optional details</strong><span>Add context, lyrics and sound information for this recording.</span></div>
          <Disclosure className="bulk-details"><DisclosureTrigger>Release details · Album, description and credits</DisclosureTrigger><DisclosureContent className="bulk-details-body">
            <label className="bulk-field">Album<input className="ui-input" maxLength={180} value={row.album} onChange={e => update(row.id, { album: e.target.value })} placeholder="Leave empty for a single release" /></label>
            <label className="bulk-field">Description<textarea className="ui-textarea" rows={5} maxLength={4000} dir="auto" value={row.description} onChange={e => update(row.id, { description: e.target.value })} /></label>
            <label className="bulk-field">Credits<textarea className="ui-textarea" rows={5} maxLength={2000} dir="auto" value={row.credits} onChange={e => update(row.id, { credits: e.target.value })} /></label>
          </DisclosureContent></Disclosure>
          <Disclosure className="bulk-details"><DisclosureTrigger>Lyrics &amp; translation</DisclosureTrigger><DisclosureContent className="bulk-details-body">
            <div className="bulk-lyric-help"><strong>How to add lyrics &amp; translation</strong><ol><li>Paste one lyric line per row, in the order heard. Repeat lines when they repeat in the audio.</li><li>For translation, write one matching line per lyric line in the same order, and choose its language. Mismatched line counts are kept as an unsynchronized translation.</li><li>In Audio &amp; artwork, choose Preview audio and capture each line’s start for faster timing, or choose word timing. Without captures, timing is estimated from recording length and text—not recognized from audio.</li></ol><p>Optional: paste lyrics with timestamps such as <code>[00:12.50] First line</code>. Complete every word in a started line, or clear that line before submitting. Editing lyrics or replacing audio clears captures.</p></div>
            {(row.lyricLineTimes ?? []).some(time => typeof time === "number") && <p className="bulk-help" role="status">{(row.lyricLineTimes ?? []).filter(time => typeof time === "number").length} line starts captured. They are kept separately from this text and added on submission. Editing lyrics clears them.</p>}
            {lyricWordCaptureProgress(parseLyricEditorLines(row.lyrics), row.lyricWordTimes ?? []).captured > 0 && <p className="bulk-help" role="status">{lyricWordCaptureProgress(parseLyricEditorLines(row.lyrics), row.lyricWordTimes ?? []).captured} word timestamps captured. They are kept separately from this text and added on submission. Editing lyrics clears them.</p>}
            <label className="bulk-field">Lyrics<textarea className="ui-textarea" rows={6} maxLength={20000} dir="auto" value={row.lyrics} onChange={e => update(row.id, { lyrics: e.target.value, lyricLineTimes: [], lyricWordTimes: [] })} /></label>
            {row.lyrics.trim() && row.translation.trim() && parseLyricEditorLines(row.lyrics).length !== parseLyricEditorLines(row.translation).length && <p className="bulk-alert" role="status">Lyrics and translation have different line counts. Match one translation line to each lyric line for line-by-line display; otherwise the translation remains unsynchronized.</p>}
            <label className="bulk-field">Translation language<SelectField aria-label={`Translation language for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.translationLanguage} onValueChange={value => update(row.id, { translationLanguage: value })} options={[{ value: "", label: "Not specified" }, ...["English", "Hindi", "Urdu", "Bengali", "Other"].map(l => ({ value: l, label: l }))]} /></label>
            <label className="bulk-field">Translation<textarea className="ui-textarea" rows={5} maxLength={20000} dir="auto" value={row.translation} onChange={e => update(row.id, { translation: e.target.value })} /></label>
            <label className="bulk-field">Transliteration<input className="ui-input" maxLength={300} value={row.transliteration} onChange={e => update(row.id, { transliteration: e.target.value })} /></label>
          </DisclosureContent></Disclosure>
          <Disclosure className="bulk-details"><DisclosureTrigger>Sound &amp; mood</DisclosureTrigger><DisclosureContent className="bulk-details-body">
            <label className="bulk-field">Performance<SelectField aria-label={`Performance for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.instrumentation} onValueChange={value => update(row.id, { instrumentation: value })} options={[{ value: "", label: "Not specified" }, { value: "VOCALS_ONLY", label: "Vocals only" }, { value: "DAFF", label: "Daff" }, { value: "INSTRUMENTS", label: "Instruments" }]} /></label>
            <fieldset className="bulk-moods"><legend>Moods / occasions <span className="bulk-help">(up to four)</span></legend><div>{moodValues.map(mood => <div className="bulk-check" key={mood}><Checkbox id={`${row.id}-${mood}`} checked={row.moods.includes(mood)} disabled={busy || !!row.submissionId || (!row.moods.includes(mood) && row.moods.length >= 4)} onCheckedChange={checked => update(row.id, { moods: checked ? [...row.moods, mood] : row.moods.filter(m => m !== mood) })} /><label htmlFor={`${row.id}-${mood}`}>{mood}</label></div>)}</div></fieldset>
          </DisclosureContent></Disclosure>
        </fieldset>
        {!row.submissionId && <div className="bulk-card-actions"><button className="ui-btn ui-btn-secondary" type="button" disabled={busy} onClick={() => void storeRows(rowsRef.current.filter(item => item.id !== row.id))}>Remove recording</button></div>}
      </article>)}</div>
    </>}

    {visitedAudioStep && <div className="bulk-audio-step" hidden={step !== 2}><div className="bulk-list-heading"><div><h2>Audio &amp; artwork</h2><p>Preview each recording when you choose. Capture lyric line starts while listening for a closer match. Artwork is optional.</p></div></div>
      <div className="bulk-rows" role="region" aria-label="Scrollable recording list" tabIndex={0}>{rows.map((row, index) => <article className="bulk-card" key={row.id}>
        <div className="bulk-card-header"><div><span className="bulk-help">RECORDING {index + 1}</span><h3>{row.title || row.file.name}</h3><span className="bulk-help">{row.file.name} · {(row.file.size / (1024 * 1024)).toFixed(2)} MB</span></div><span className={`bulk-status bulk-status-${row.state}`}>{row.state}</span></div>
        <AudioPreview active={step === 2} file={row.file} lyrics={row.lyrics} translation={row.translation} lineTimes={row.lyricLineTimes ?? []} wordTimes={row.lyricWordTimes ?? []} onWordTimesChange={times => { void update(row.id, { lyricWordTimes: times }); }} locked={busy || !!row.submissionId || row.state === "published"} onLineTimesChange={times => { void update(row.id, { lyricLineTimes: times }); }} />
        <fieldset className="bulk-fields" disabled={busy || !!row.submissionId || row.state === "published"}>
          <label className="bulk-field">Replace audio file<input className="bulk-native-file" type="file" accept=".aac,.flac,.m4a,.mp4,.mp3,.ogg,.oga,.opus,.wav,.webm" onChange={e => { const file = e.target.files?.[0]; if (file) void update(row.id, { file, lyricLineTimes: [], lyricWordTimes: [] }); e.target.value = ""; }} /></label>
          <label className="bulk-field">Cover artwork (optional)<input className="bulk-native-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { const file = e.target.files?.[0]; if (file) void update(row.id, { artwork: file }); e.target.value = ""; }} /></label>
          <p className="bulk-help">Recommended: 1200 × 1200 px (1:1). Smaller images are accepted and may look less sharp. JPEG, PNG or WebP · maximum 5 MB.</p>
          {row.artwork && <button className="ui-btn ui-btn-secondary ui-btn-sm bulk-remove-art" type="button" onClick={() => update(row.id, { artwork: undefined })}>Remove artwork</button>}
        </fieldset>
        {row.artwork && <ArtworkPreview file={row.artwork} />}
        {row.submissionId && <p className="bulk-help">Files are locked while this upload is in progress. Withdraw it in the review step to change them.</p>}
      </article>)}</div>
    </div>}

    {step === 3 && <><div className="bulk-list-heading"><div><h2>Review &amp; {creator ? "submit" : "publish"}</h2><p>{creator ? "Each recording is submitted separately for review; none are published automatically." : "Valid recordings are uploaded and published one at a time."} Completed items leave the batch automatically.</p></div></div>
      <div className="bulk-rows" role="region" aria-label="Scrollable recording list" tabIndex={0}>{rows.map((row, index) => {
        const issues = validateRecording(row, defaultLanguage, rows);
        return <article className="bulk-card" key={row.id}>
          <div className="bulk-card-header"><div><span className="bulk-help">RECORDING {index + 1}</span><h3>{row.title || row.file.name}</h3><span className="bulk-help">{row.artist || "Artist not provided"} · {row.language || defaultLanguage || "Language not selected"}</span></div><span className={`bulk-status bulk-status-${row.state}`}>{row.state}</span></div>
          <p className="bulk-help">Audio: {row.file.name} · Artwork: {row.artwork?.name || "None"}</p>
          {row.note && <p className={row.state === "failed" ? "bulk-alert" : "bulk-notice"} role="status">{row.note}</p>}
          {issues.length > 0 && <div className="bulk-alert"><strong>Check this recording before uploading:</strong><ul>{issues.map(issue => <li key={issue}>{issue}</li>)}</ul></div>}
          <div className="bulk-card-actions">{row.state === "failed" && <button className="ui-btn ui-btn-secondary" type="button" disabled={busy || !rights || reading || loadingDraft || loadFailed} onClick={() => void publish(row.id)}>Retry this recording</button>}
            {!row.submissionId && <button className="ui-btn ui-btn-secondary" type="button" disabled={busy} onClick={() => void storeRows(rowsRef.current.filter(item => item.id !== row.id))}>Remove</button>}
            {row.state === "published" && <button className="ui-btn ui-btn-secondary" type="button" disabled={busy} onClick={() => void storeRows(rowsRef.current.filter(item => item.id !== row.id))}>Remove from saved batch</button>}
            {row.submissionId && row.state !== "published" && <button className="ui-btn ui-btn-secondary" type="button" disabled={busy} onClick={() => void cancelRow(row)}>Withdraw upload and unlock details</button>}
          </div>
        </article>;
      })}</div>
      <div className="bulk-settings bulk-review-settings"><div className="bulk-rights"><span className="bulk-label">Rights &amp; permissions</span>
        <div className="bulk-check"><Checkbox id="bulk-rights" checked={rights} disabled={busy} onCheckedChange={setRights} /><label htmlFor="bulk-rights">I am authorized to submit and publish all selected recordings, lyrics and artwork. <strong>Required</strong></label></div>
        <div className="bulk-check"><Checkbox id="bulk-offline" checked={offline} disabled={busy} onCheckedChange={setOffline} /><label htmlFor="bulk-offline">Rights holders permit offline listening.</label></div>
        <div className="bulk-check"><Checkbox id="bulk-download" checked={downloads} disabled={busy} onCheckedChange={setDownloads} /><label htmlFor="bulk-download">Rights holders permit audio downloads.</label></div>
        <p className="bulk-help">Permissions are locked per recording once its upload starts. Withdraw an unfinished upload to change them.</p>
      </div></div>
    </>}
    <div className="bulk-footer">
      {step > 1 && <button className="ui-btn ui-btn-secondary" type="button" disabled={busy || reading} onClick={() => changeStep(step - 1)}>Back</button>}
      {step < 3 ? <button className="ui-btn" type="button" disabled={!rows.length || busy || reading || loadingDraft || loadFailed} onClick={() => changeStep(step + 1)}>Continue to {step === 1 ? "audio & artwork" : "review"}</button> : <button type="button" className="ui-btn" disabled={!rows.length || busy || reading || loadingDraft || loadFailed || !rights} onClick={() => void publish()}>{busy ? (creator ? "Submitting…" : "Publishing…") : (creator ? "Submit / retry recordings" : "Publish / retry recordings")}</button>}
    </div>
  </section>;
}
