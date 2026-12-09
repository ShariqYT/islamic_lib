"use client";
import { useEffect, useRef, useState } from "react";
import { catalogLanguages } from "@/lib/validation/catalog";
import { moodValues } from "@/lib/catalog/sound";
import { SelectField } from "@/app/ui/select";
import { Checkbox } from "@/app/ui/checkbox";
import { confirmAction } from "@/app/ui/confirm-dialog";

const audioTypes: Record<string, string> = { aac: "audio/aac", flac: "audio/flac", m4a: "audio/mp4", mp4: "audio/mp4", mp3: "audio/mpeg", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", webm: "audio/webm" };
type Row = { id: string; file: File; title: string; artist: string; album: string; language: string; lyrics: string; translation: string; translationLanguage: string; transliteration: string; moods: string[]; credits: string; description: string; type: string; instrumentation: string; artwork?: File; note: string; submissionId?: string; uploaded?: boolean; state: "ready" | "working" | "failed" | "published" };

async function post(url: string, body: object) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

export function BulkUpload() {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [rights, setRights] = useState(false);
  const [offline, setOffline] = useState(false);
  const [downloads, setDownloads] = useState(false);
  const [defaultLanguage, setDefaultLanguage] = useState("");
  const rowsRef = useRef(rows);
  useEffect(() => { rowsRef.current = rows; }, [rows]);
  useEffect(() => {
    const onUnload = (event: BeforeUnloadEvent) => { if (rowsRef.current.some(row => row.submissionId && row.state !== "published")) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);
  function update(id: string, patch: Partial<Row>) { setRows(current => current.map(row => row.id === id ? { ...row, ...patch } : row)); }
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
        setRows(current => [...current, { id: crypto.randomUUID(), file, title: tags?.title ?? "", artist: tags?.artist ?? "", album: tags?.album ?? "", language: "", lyrics: tags?.lyrics?.find(item => item.text)?.text ?? "", translation: "", translationLanguage: "", transliteration: "", moods: [], credits: "", description: "", type: "NASHEED", instrumentation: "", artwork, note, state: "ready" }]);
      }
    } finally { setReading(false); }
  }
  async function publish() {
    if (!rights || busy || reading) return;
    setBusy(true);
    try {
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
        update(row.id, { state: "working", note: row.uploaded ? "Verifying and publishing…" : "Uploading…" });
        try {
          let id = row.submissionId;
          let links: { uploadUrl: string; artworkUploadUrl?: string } | undefined;
          if (!id) {
            const created = await post("/api/admin/bulk-upload", { title: row.title, artistName: row.artist, albumTitle: row.album, language, lyrics: row.lyrics, translation: row.translation, ...(row.translationLanguage ? { translationLanguage: row.translationLanguage } : {}), transliteration: row.transliteration, credits: row.credits, description: row.description, recordingType: row.type, ...(row.instrumentation ? { instrumentation: row.instrumentation } : {}), moods: row.moods, rightsDeclaration: true, offlinePermissionDeclaration: offline, downloadPermissionDeclaration: downloads, audio: { filename: row.file.name, contentType, sizeBytes: row.file.size }, ...(row.artwork ? { artwork: { filename: row.artwork.name, contentType: row.artwork.type, sizeBytes: row.artwork.size } } : {}) });
            id = created.submissionId;
            if (!id) throw new Error("Upload did not return an identifier. Check the catalog before retrying.");
            links = created;
            update(row.id, { submissionId: id });
          }
          if (!row.uploaded) {
            links ??= await post(`/api/admin/bulk-upload/${id}`, { action: "refresh" });
            if (!links?.uploadUrl) throw new Error("The upload URL is unavailable.");
            const upload = await fetch(links.uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: row.file });
            if (!upload.ok) throw new Error("Audio upload failed. Retry this item.");
            if (row.artwork) {
              if (!links.artworkUploadUrl) throw new Error("Artwork upload URL is unavailable.");
              const artUpload = await fetch(links.artworkUploadUrl, { method: "PUT", headers: { "Content-Type": row.artwork.type }, body: row.artwork });
              if (!artUpload.ok) throw new Error("Artwork upload failed. Retry this item.");
            }
            update(row.id, { uploaded: true, note: "Verifying and publishing…" });
          }
          await post(`/api/admin/bulk-upload/${id}`, { action: "publish" });
          update(row.id, { state: "published", note: "Published to the catalog." });
        } catch (error) { update(row.id, { state: "failed", note: error instanceof Error ? error.message : "Upload failed." }); }
      }
    } finally { setBusy(false); }
  }
  async function cancelRow(row: Row) {
    if (!row.submissionId || busy) return;
    if (!await confirmAction({ title: "Withdraw this upload?", description: "Its details will be unlocked and uploaded files removed where possible. Published tracks cannot be withdrawn here.", confirmLabel: "Withdraw upload", tone: "danger" })) return;
    setBusy(true);
    try {
      const result = await post(`/api/admin/bulk-upload/${row.submissionId}`, { action: "cancel" });
      update(row.id, { submissionId: undefined, uploaded: false, state: "ready", note: result.cleanupFailures ? "Upload withdrawn, but some stored files could not be cleaned up. Contact an administrator." : "Upload withdrawn. Correct the details or files before publishing again." });
    } catch (error) {
      update(row.id, { state: "failed", note: error instanceof Error ? error.message : "Could not withdraw this upload. Check its status before retrying." });
    } finally { setBusy(false); }
  }
  return <section className="bulk-upload">
    <p>Choose multiple files. Embedded title, artist, album and supported cover art are read when available; check every field. Files are uploaded one at a time. Keep this page open until the batch completes; an interrupted batch cannot be restored after a reload. If a request times out, check the catalog before retrying.</p>
    <label className="ui-btn ui-btn-secondary">{reading ? "Reading tags…" : "Choose audio files"}<input type="file" multiple accept=".aac,.flac,.m4a,.mp4,.mp3,.ogg,.oga,.opus,.wav,.webm" hidden disabled={busy || reading} onChange={e => { void addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} /></label>
    <label> Default language for rows without a language <SelectField aria-label="Default language" value={defaultLanguage} disabled={busy} onValueChange={setDefaultLanguage} options={[{ value: "", label: "Choose language" }, ...catalogLanguages.map(l => ({ value: l, label: l }))]} /></label>
    <p><label><Checkbox checked={rights} disabled={busy} onCheckedChange={setRights} aria-label="Confirm publishing rights" /> I am authorized to publish all selected recordings, lyrics and artwork.</label></p>
    <p><label><Checkbox checked={offline} disabled={busy} onCheckedChange={setOffline} aria-label="Allow offline listening" /> Rights holders permit offline listening.</label> <label><Checkbox checked={downloads} disabled={busy} onCheckedChange={setDownloads} aria-label="Allow audio downloads" /> Rights holders permit audio downloads.</label></p>
    <p>{rows.length} selected · {rows.filter(r => r.state === "published").length} published</p>
    {rows.map(row => <div key={row.id}><fieldset disabled={busy || !!row.submissionId || row.state === "published"} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 16, margin: "12px 0" }}>
      <legend>{row.file.name} · {row.state}</legend>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 }}>
        {([ ["title", "Title (required)"], ["artist", "Artist (required)"], ["album", "Album"] ] as const).map(([key,label]) => <label key={key}>{label}<input className="ui-input" value={row[key]} onChange={e => update(row.id, { [key]: e.target.value })} /></label>)}
        <label>Language<SelectField aria-label={`Language for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.language} onValueChange={value => update(row.id, { language: value })} options={[{ value: "", label: "Use default" }, ...catalogLanguages.map(l => ({ value: l, label: l }))]} /></label>
        <label>Recording type<SelectField aria-label={`Recording type for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.type} onValueChange={value => update(row.id, { type: value })} options={[{ value: "NASHEED", label: "Nasheed" }, { value: "NAAT", label: "Naat" }]} /></label>
        <label>Performance<SelectField aria-label={`Performance for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.instrumentation} onValueChange={value => update(row.id, { instrumentation: value })} options={[{ value: "", label: "Not specified" }, { value: "VOCALS_ONLY", label: "Vocals only" }, { value: "DAFF", label: "Daff" }, { value: "INSTRUMENTS", label: "Instruments" }]} /></label>
      </div>
      <div><h3>Optional details &amp; artwork</h3><label>Transliteration<input className="ui-input" value={row.transliteration} onChange={e => update(row.id, { transliteration: e.target.value })} /></label><label>Credits<textarea className="ui-textarea" value={row.credits} onChange={e => update(row.id, { credits: e.target.value })} /></label><label>Description<textarea className="ui-textarea" value={row.description} onChange={e => update(row.id, { description: e.target.value })} /></label><label>Lyrics<textarea className="ui-textarea" value={row.lyrics} onChange={e => update(row.id, { lyrics: e.target.value })} /></label><label>Translation<textarea className="ui-textarea" value={row.translation} onChange={e => update(row.id, { translation: e.target.value })} /></label><label>Translation language<SelectField aria-label={`Translation language for ${row.file.name}`} disabled={busy || !!row.submissionId} value={row.translationLanguage} onValueChange={value => update(row.id, { translationLanguage: value })} options={[{ value: "", label: "Not specified" }, ...["English", "Hindi", "Urdu", "Bengali", "Other"].map(l => ({ value: l, label: l }))]} /></label><fieldset><legend>Moods / occasions (up to four)</legend>{moodValues.map(mood => <label key={mood}><Checkbox aria-label={`${mood} for ${row.file.name}`} checked={row.moods.includes(mood)} disabled={busy || !!row.submissionId || (!row.moods.includes(mood) && row.moods.length >= 4)} onCheckedChange={checked => update(row.id, { moods: checked ? [...row.moods, mood] : row.moods.filter(m => m !== mood) })} /> {mood} </label>)}</fieldset><label>Artwork {row.artwork ? `(${row.artwork.name})` : "(optional)"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => update(row.id, { artwork: e.target.files?.[0] })} /></label>{row.artwork && <button type="button" onClick={() => update(row.id, { artwork: undefined })}>Remove artwork</button>}</div>
      <p role="status">{row.note}{row.submissionId && row.state !== "published" ? " Details are locked for this upload; retry without creating another." : ""}</p>
      {!row.submissionId && <button type="button" onClick={() => setRows(current => current.filter(item => item.id !== row.id))}>Remove</button>}
    </fieldset>{row.submissionId && row.state !== "published" && <button type="button" disabled={busy} onClick={() => void cancelRow(row)}>Withdraw upload and unlock details</button>}</div>)}
    <button type="button" className="ui-btn" disabled={!rows.length || busy || reading || !rights} onClick={() => void publish()}>{busy ? "Publishing…" : "Publish / retry selected recordings"}</button>
  </section>;
}
