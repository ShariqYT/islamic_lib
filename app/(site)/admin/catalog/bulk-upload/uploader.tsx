"use client";
import { useEffect, useRef, useState } from "react";
import { catalogLanguages } from "@/lib/validation/catalog";
import { moodValues } from "@/lib/catalog/sound";
import { SelectField } from "@/app/ui/select";
import { Checkbox } from "@/app/ui/checkbox";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { loadDraft, saveDraft } from "./draft-store";
import { packFile, unpackFile, type SavedFile } from "./draft-files";

const audioTypes: Record<string, string> = { aac: "audio/aac", flac: "audio/flac", m4a: "audio/mp4", mp4: "audio/mp4", mp3: "audio/mpeg", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", webm: "audio/webm" };
type Row = { id: string; file: File; title: string; artist: string; album: string; language: string; lyrics: string; translation: string; translationLanguage: string; transliteration: string; moods: string[]; credits: string; description: string; type: string; instrumentation: string; artwork?: File; note: string; submissionId?: string; uploaded?: boolean; offlinePermission?: boolean; downloadPermission?: boolean; state: "ready" | "working" | "failed" | "published" };

type SavedRow = Omit<Row, "file" | "artwork"> & { file: SavedFile; artwork?: SavedFile };

async function post(url: string, body: object) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status}).`) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data;
}

export function BulkUpload({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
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
  const [savingDraft, setSavingDraft] = useState(false);
  const pendingWrites = useRef(0);
  const pendingBatch = useRef<{ snapshot: SavedRow[]; waiters: Array<{ resolve: () => void; reject: (error: unknown) => void }> } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [storageError, setStorageError] = useState("");
  const draftKey = `admin:${userId}`;
  useEffect(() => {
    let active = true;
    void loadDraft<SavedRow[]>(draftKey).then(saved => {
      if (!active) return;
      const restored: Row[] = Array.isArray(saved) ? saved.map(row => ({ ...row, file: unpackFile(row.file), artwork: row.artwork ? unpackFile(row.artwork) : undefined, ...(row.state === "working" ? { state: "failed" as const, note: "Upload interrupted. Retry to check its server status." } : {}) })) : [];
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
    }).finally(() => { pendingWrites.current -= 1; if (!pendingWrites.current) setSavingDraft(false); });
  }
  function storeRows(next: Row[], immediate = false) {
    rowsRef.current = next;
    setRows(next);
    const snapshot: SavedRow[] = next.map(row => ({ ...row, file: packFile(row.file), artwork: row.artwork ? packFile(row.artwork) : undefined }));
    if (!pendingBatch.current) {
      pendingBatch.current = { snapshot, waiters: [] };
      pendingWrites.current += 1;
      setSavingDraft(true);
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
  async function publish() {
    if (!rights || busy || reading || loadingDraft || loadFailed) return;
    setBusy(true);
    try {
      await checkpoint();
      const initial = rowsRef.current;
      for (const row of initial) {
        if (row.state === "published") continue;
        const language = row.language || defaultLanguage;
        const contentType = audioTypes[row.file.name.split(".").pop()?.toLowerCase() ?? ""];
        const duplicate = initial.some(other => other.id !== row.id && other.title.trim().toLowerCase() === row.title.trim().toLowerCase() && other.artist.trim().toLowerCase() === row.artist.trim().toLowerCase());
        if (!row.title.trim() || !row.artist.trim() || !language || (row.translation.trim() && !row.translationLanguage) || !contentType || row.file.size < 8192 || row.file.size > 100 * 1024 * 1024 || duplicate) {
          update(row.id, { state: "failed", note: duplicate ? "Duplicate title and artist in this batch; remove or correct it." : "Title, artist, language, translation language when translating, and a supported audio file (8 KB–100 MB) are required." });
          continue;
        }
        void update(row.id, { state: "working", note: "Checking upload status…" });
        try {
          const id = row.submissionId ?? Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");
          // Persist the stable identifier before any server request: a lost response can be retried safely.
          await update(row.id, { submissionId: id, language, offlinePermission: row.offlinePermission ?? offline, downloadPermission: row.downloadPermission ?? downloads });
          const created = await post("/api/admin/bulk-upload", { submissionId: id, title: row.title, artistName: row.artist, albumTitle: row.album, language, lyrics: row.lyrics, translation: row.translation, ...(row.translationLanguage ? { translationLanguage: row.translationLanguage } : {}), transliteration: row.transliteration, credits: row.credits, description: row.description, recordingType: row.type, ...(row.instrumentation ? { instrumentation: row.instrumentation } : {}), moods: row.moods, rightsDeclaration: true, offlinePermissionDeclaration: row.offlinePermission ?? offline, downloadPermissionDeclaration: row.downloadPermission ?? downloads, audio: { filename: row.file.name, contentType, sizeBytes: row.file.size }, ...(row.artwork ? { artwork: { filename: row.artwork.name, contentType: row.artwork.type, sizeBytes: row.artwork.size } } : {}) });
          if (created.status === "APPROVED" && created.trackId) {
            await update(row.id, { state: "published", note: "Published to the catalog." });
            continue;
          }
          if (created.status && !["UPLOADING", "PENDING", "IN_REVIEW"].includes(created.status)) throw new Error("This upload is no longer publishable. Check its status in submissions.");
          if (!created.status || created.status === "UPLOADING") {
            const links = created.uploadUrl ? created : await post(`/api/admin/bulk-upload/${id}`, { action: "refresh" });
            if (!links.uploadUrl) throw new Error("The upload URL is unavailable.");
            const upload = await fetch(links.uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: row.file });
            if (!upload.ok) throw new Error("Audio upload failed. Retry this item.");
            if (row.artwork) {
              if (!links.artworkUploadUrl) throw new Error("Artwork upload URL is unavailable.");
              const artUpload = await fetch(links.artworkUploadUrl, { method: "PUT", headers: { "Content-Type": row.artwork.type }, body: row.artwork });
              if (!artUpload.ok) throw new Error("Artwork upload failed. Retry this item.");
            }
          }
          await update(row.id, { uploaded: true, note: "Verifying and publishing…" });
          await post(`/api/admin/bulk-upload/${id}`, { action: "publish" });
          await update(row.id, { state: "published", note: "Published to the catalog." });
        } catch (error) { void update(row.id, { state: "failed", note: error instanceof Error ? error.message : "Upload failed." }); }
      }
    } catch { /* The storage error is displayed; never start without a saved checkpoint. */ } finally { setBusy(false); }
  }
  async function cancelRow(row: Row) {
    if (!row.submissionId || busy) return;
    if (!await confirmAction({ title: "Withdraw this upload?", description: "Its details will be unlocked and uploaded files removed where possible. Published tracks cannot be withdrawn here.", confirmLabel: "Withdraw upload", tone: "danger" })) return;
    setBusy(true);
    try {
      const result = await post(`/api/admin/bulk-upload/${row.submissionId}`, { action: "cancel" });
      update(row.id, { submissionId: undefined, uploaded: false, offlinePermission: undefined, downloadPermission: undefined, state: "ready", note: result.cleanupFailures ? "Upload withdrawn, but some stored files could not be cleaned up. Contact an administrator." : "Upload withdrawn. Correct the details or files before publishing again." });
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 404) {
        void update(row.id, { submissionId: undefined, uploaded: false, offlinePermission: undefined, downloadPermission: undefined, state: "ready", note: "No unfinished upload was found. Check the catalog before starting again." });
      } else {
        void update(row.id, { state: "failed", note: error instanceof Error ? error.message : "Could not withdraw this upload. Check its status before retrying." });
      }
    } finally { setBusy(false); }
  }
  return <section className="bulk-upload">
    <p>Choose multiple files and check their details. Files upload one at a time. This browser saves the batch and files locally so you can resume after a reload; browser storage can be cleared or run out. Use one tab for this batch. Confirm rights again after returning.</p>
    {loadingDraft && <p role="status">Loading saved batch…</p>}
    {savingDraft && <p role="status">Saving batch to this browser…</p>}
    {storageError && <p role="alert">{storageError}</p>}
    <label className="ui-btn ui-btn-secondary">{reading ? "Reading tags…" : "Choose audio files"}<input type="file" multiple accept=".aac,.flac,.m4a,.mp4,.mp3,.ogg,.oga,.opus,.wav,.webm" hidden disabled={busy || reading || loadingDraft || loadFailed} onChange={e => { void addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} /></label>
    <label> Default language for rows without a language <SelectField aria-label="Default language" value={defaultLanguage} disabled={busy} onValueChange={setDefaultLanguage} options={[{ value: "", label: "Choose language" }, ...catalogLanguages.map(l => ({ value: l, label: l }))]} /></label>
    <p><label><Checkbox checked={rights} disabled={busy} onCheckedChange={setRights} aria-label="Confirm publishing rights" /> I am authorized to publish all selected recordings, lyrics and artwork.</label></p>
    <p><label><Checkbox checked={offline} disabled={busy} onCheckedChange={setOffline} aria-label="Allow offline listening" /> Rights holders permit offline listening.</label> <label><Checkbox checked={downloads} disabled={busy} onCheckedChange={setDownloads} aria-label="Allow audio downloads" /> Rights holders permit audio downloads.</label></p>
    <p>{rows.length} selected · {rows.filter(r => r.state === "published").length} published</p>
    {rows.map(row => <div key={row.id}><fieldset disabled={busy || !!row.submissionId || row.state === "published"} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 16, margin: "12px 0" }}>
      <legend>{row.file.name} · {row.state}</legend>
      <label>Replace audio file<input type="file" accept=".aac,.flac,.m4a,.mp4,.mp3,.ogg,.oga,.opus,.wav,.webm" onChange={e => { const file = e.target.files?.[0]; if (file) void update(row.id, { file }); e.target.value = ""; }} /></label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 }}>
        {([ ["title", "Title (required)"], ["artist", "Artist (required)"], ["album", "Album"] ] as const).map(([key,label]) => <label key={key}>{label}<input className="ui-input" value={row[key]} onChange={e => update(row.id, { [key]: e.target.value })} /></label>)}
        <label>Language<SelectField aria-label={`Language for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.language} onValueChange={value => update(row.id, { language: value })} options={[{ value: "", label: "Use default" }, ...catalogLanguages.map(l => ({ value: l, label: l }))]} /></label>
        <label>Recording type<SelectField aria-label={`Recording type for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.type} onValueChange={value => update(row.id, { type: value })} options={[{ value: "NASHEED", label: "Nasheed" }, { value: "NAAT", label: "Naat" }]} /></label>
        <label>Performance<SelectField aria-label={`Performance for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.instrumentation} onValueChange={value => update(row.id, { instrumentation: value })} options={[{ value: "", label: "Not specified" }, { value: "VOCALS_ONLY", label: "Vocals only" }, { value: "DAFF", label: "Daff" }, { value: "INSTRUMENTS", label: "Instruments" }]} /></label>
      </div>
      <div><h3>Optional details &amp; artwork</h3><label>Transliteration<input className="ui-input" value={row.transliteration} onChange={e => update(row.id, { transliteration: e.target.value })} /></label><label>Credits<textarea className="ui-textarea" value={row.credits} onChange={e => update(row.id, { credits: e.target.value })} /></label><label>Description<textarea className="ui-textarea" value={row.description} onChange={e => update(row.id, { description: e.target.value })} /></label><label>Lyrics<textarea className="ui-textarea" value={row.lyrics} onChange={e => update(row.id, { lyrics: e.target.value })} /></label><label>Translation<textarea className="ui-textarea" value={row.translation} onChange={e => update(row.id, { translation: e.target.value })} /></label><label>Translation language<SelectField aria-label={`Translation language for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.translationLanguage} onValueChange={value => update(row.id, { translationLanguage: value })} options={[{ value: "", label: "Not specified" }, ...["English", "Hindi", "Urdu", "Bengali", "Other"].map(l => ({ value: l, label: l }))]} /></label><fieldset><legend>Moods / occasions (up to four)</legend>{moodValues.map(mood => <label key={mood}><Checkbox aria-label={`${mood} for ${row.file.name}`} checked={row.moods.includes(mood)} disabled={busy || !!row.submissionId || (!row.moods.includes(mood) && row.moods.length >= 4)} onCheckedChange={checked => update(row.id, { moods: checked ? [...row.moods, mood] : row.moods.filter(m => m !== mood) })} /> {mood} </label>)}</fieldset><label>Artwork {row.artwork ? `(${row.artwork.name})` : "(optional)"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => update(row.id, { artwork: e.target.files?.[0] })} /></label>{row.artwork && <button type="button" onClick={() => update(row.id, { artwork: undefined })}>Remove artwork</button>}</div>
      <p role="status">{row.note}{row.submissionId && row.state !== "published" ? " Details are locked for this upload; retry without creating another." : ""}</p>
      {!row.submissionId && <button type="button" onClick={() => void storeRows(rowsRef.current.filter(item => item.id !== row.id))}>Remove</button>}
    </fieldset>{row.state === "published" && <button type="button" disabled={busy} onClick={() => void storeRows(rowsRef.current.filter(item => item.id !== row.id))}>Remove from saved batch</button>}{row.submissionId && row.state !== "published" && <button type="button" disabled={busy} onClick={() => void cancelRow(row)}>Withdraw upload and unlock details</button>}</div>)}
    <button type="button" className="ui-btn" disabled={!rows.length || busy || reading || loadingDraft || loadFailed || !rights} onClick={() => void publish()}>{busy ? "Publishing…" : "Publish / retry selected recordings"}</button>
  </section>;
}
