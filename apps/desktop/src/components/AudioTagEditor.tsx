import { useEffect, useId, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Disc3, ImagePlus, SlidersHorizontal } from "lucide-react";
import type { Track } from "../types";
import { squareCrop } from "../lib/crop";
import { GooeyModal } from "./ui/gooey-modal";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { nativeLibraryService } from "../services/adapters";
import { usePlayer } from "../stores/player";

export function AudioTagEditor({ track, onClose, open = true, sourceRect, returnFocus }: { track: Track; onClose: () => void; open?: boolean; sourceRect?: { left: number; top: number; width: number; height: number }; returnFocus?: () => void }) {
  const [title, setTitle] = useState(track.title);
  const [artist, setArtist] = useState(track.reciter);
  const [album, setAlbum] = useState(track.album);
  const [genre, setGenre] = useState("");
  const [year, setYear] = useState("");
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [art, setArt] = useState<string | null>(null);
  const [removeArt, setRemoveArt] = useState(false);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [saveMode, setSaveMode] = useState<"copy" | "original">("copy");
  const [confirmOriginal, setConfirmOriginal] = useState(false);
  const saveOptionsName = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => () => { if (art) URL.revokeObjectURL(art); }, [art]);
  useEffect(() => {
    if (imageSize && window.innerHeight <= 700 && image.current) {
      image.current.scrollIntoView({ block: "nearest" });
      const scroller = image.current.closest<HTMLElement>(".tag-editor");
      if (scroller) scroller.scrollTop += 70; // Keep the preview above the sticky action bar.
    }
  }, [imageSize]);
  const crop = imageSize ? squareCrop(imageSize.width, imageSize.height, zoom, x, y) : null;
  const mark = (name: string) => setDirty((old) => ({ ...old, [name]: true }));
  const save = async () => {
    if (busy || !track.path) return;
    if (year && (!/^\d{1,4}$/.test(year) || (Number(year) < 1 || Number(year) > 9999))) { setMessage("Enter a year from 1 to 9999."); return; }
    setBusy(true); setMessage("");
    try {
      let artworkJpeg: number[] | null = null;
      if (art) {
        if (!image.current || !crop) throw new Error("Wait for the image to load.");
        const canvas = document.createElement("canvas"); canvas.width = 800; canvas.height = 800;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Image editing is unavailable.");
        context.fillStyle = "#fff"; context.fillRect(0, 0, 800, 800);
        context.drawImage(image.current, crop.x, crop.y, crop.side, crop.side, 0, 0, 800, 800);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
        if (!blob || blob.size > 3 * 1024 * 1024) throw new Error("Could not prepare this artwork.");
        artworkJpeg = Array.from(new Uint8Array(await blob.arrayBuffer()));
      }
      const result = await invoke<{ path: string; backupPath: string | null } | null>("export_tagged_audio", { path: track.path, saveMode, edit: {
        title: dirty.title ? title : null, artist: dirty.artist ? artist : null, album: dirty.album ? album : null,
        genre: dirty.genre ? genre : null, year: year ? Number(year) : null, artworkJpeg, removeArtwork: removeArt,
      } });
      if (!result) setMessage("Save cancelled. Your original file was not changed.");
      else if (saveMode === "original") {
        let refreshNotice = "";
        try {
          const updated = await nativeLibraryService.scanFiles([result.path]);
          if (updated.length) usePlayer.getState().addOnlineTracks(updated);
          else refreshNotice = " Refresh your library to see the new tags.";
        } catch { refreshNotice = " Refresh your library to see the new tags."; }
        setMessage(`Original updated. Backup saved at ${result.backupPath}.${refreshNotice}`);
      } else setMessage(`Saved an edited copy to ${result.path}. Your original file was not changed.`);
      setConfirmOriginal(false);
    } catch (error) { setConfirmOriginal(false); setMessage(typeof error === "string" ? error : error instanceof Error ? error.message : "Could not save the recording."); }
    finally { setBusy(false); }
  };
  return <GooeyModal open={open} sourceRect={sourceRect} returnFocus={() => { if (!busy) returnFocus?.(); }} sourceLabel="Edit tags and artwork…" title="Edit recording tags" icon={<SlidersHorizontal size={17} />} onClose={() => { if (!busy) onClose(); }} width={680}>
    <div className="tag-editor">
      <div className="tag-editor-intro"><span className="tag-editor-intro-icon"><Disc3 size={20} /></span><div><span className="tag-editor-eyebrow">YOUR RECORDING</span><strong>{track.title}</strong><p>Update the details and artwork on this device.</p></div></div>
      <section className="tag-editor-section"><div className="tag-editor-section-heading"><div><span className="tag-editor-eyebrow">RECORDING DETAILS</span><h3>Tags</h3></div><p>Unchanged fields are preserved.</p></div>
      <div className="tag-editor-fields">
        <label>Title<Input disabled={busy} value={title} maxLength={250} onChange={(e) => { setTitle(e.target.value); mark("title"); }} /></label>
        <label>Reciter / artist<Input disabled={busy} value={artist} maxLength={250} onChange={(e) => { setArtist(e.target.value); mark("artist"); }} /></label>
        <label>Album<Input disabled={busy} value={album} maxLength={250} onChange={(e) => { setAlbum(e.target.value); mark("album"); }} /></label>
        <label>Genre <small>Leave unchanged unless edited</small><Input disabled={busy} value={genre} maxLength={250} placeholder="Leave unchanged" onChange={(e) => { setGenre(e.target.value); mark("genre"); }} /></label>
        <label>Year <small>Leave blank to keep existing</small><Input disabled={busy} type="number" min="1" max="9999" value={year} onChange={(e) => setYear(e.target.value)} /></label>
      </div>
      </section>
      <section className="tag-editor-section"><div className="tag-editor-section-heading"><div><span className="tag-editor-eyebrow">MAKE IT YOURS</span><h3>Cover artwork</h3></div><ImagePlus size={19} aria-hidden="true" /></div>
      <label className="tag-editor-upload"><span>Choose new artwork</span><span className="tag-editor-upload-control"><ImagePlus size={16} aria-hidden="true" /><span>{art ? "Change artwork" : "Choose image"}</span></span><span className="tag-editor-upload-hint">JPEG, PNG or WebP · up to 10 MB</span><input disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
        if (!file) return;
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) { setMessage("Choose a JPEG, PNG or WebP under 10 MB."); return; }
        setArt(URL.createObjectURL(file)); setImageSize(null); setZoom(1); setX(50); setY(50); setRemoveArt(false); setMessage("");
      }} /></label>
      {art && <p role="status">New artwork selected. Scroll to adjust the preview before saving.</p>}
      {art && <div className="tag-editor-art">
        <div className="tag-editor-preview"><img ref={image} src={art} alt="Artwork crop preview" onLoad={(e) => setImageSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} onError={() => setMessage("Could not open this image.")} style={crop && imageSize ? { width: `${imageSize.width / crop.side * 100}%`, height: `${imageSize.height / crop.side * 100}%`, left: `${-crop.x / crop.side * 100}%`, top: `${-crop.y / crop.side * 100}%` } : { visibility: "hidden" }} /></div>
        <div className="tag-editor-sliders"><label>Zoom<input disabled={busy} type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label><label>Horizontal position<input disabled={busy} type="range" min="0" max="100" value={x} onChange={(e) => setX(Number(e.target.value))} /></label><label>Vertical position<input disabled={busy} type="range" min="0" max="100" value={y} onChange={(e) => setY(Number(e.target.value))} /></label><Button size="sm" variant="ghost" disabled={busy} onClick={() => setArt(null)}>Keep original artwork</Button></div>
      </div>}
      {!art && <label><input disabled={busy} type="checkbox" checked={removeArt} onChange={(e) => setRemoveArt(e.target.checked)} /> Remove existing front cover</label>}
      </section>
      <fieldset className="tag-editor-save-options" disabled={busy}>
        <legend>Save options</legend>
        <p>Choose how to apply your changes.</p>
        <label className={saveMode === "copy" ? "is-selected" : ""}><input type="radio" name={saveOptionsName} value="copy" checked={saveMode === "copy"} onChange={() => { setSaveMode("copy"); setConfirmOriginal(false); setMessage(""); }} /> <span><strong>Save edited copy</strong><small>Choose a new file; the original stays untouched.</small></span></label>
        <label className={saveMode === "original" ? "is-selected" : ""}><input type="radio" name={saveOptionsName} value="original" checked={saveMode === "original"} onChange={() => { setSaveMode("original"); setConfirmOriginal(false); setMessage(""); }} /> <span><strong>Save to original</strong><small>Replace the original after saving a backup in its folder.</small></span></label>
      </fieldset>
      {message && <p role="status" className="tag-editor-message">{message}</p>}
      <div className="tag-editor-actions">
        {confirmOriginal && <div className="tag-editor-warning" role="alert"><strong>Replace the original recording?</strong><p>A backup will be kept in the .islamiclib-backups folder beside the recording. Close or pause other programs using this file before continuing.</p></div>}
        {saveMode === "copy" ? <Button disabled={busy || (Boolean(art) && !imageSize)} onClick={() => void save()}>{busy ? "Saving copy…" : "Save edited copy"}</Button> : confirmOriginal ? <><Button disabled={busy || (Boolean(art) && !imageSize)} onClick={() => void save()}>{busy ? "Saving original…" : "Confirm replace original"}</Button><Button variant="ghost" disabled={busy} onClick={() => setConfirmOriginal(false)}>Cancel replacement</Button></> : <Button disabled={busy || (Boolean(art) && !imageSize)} onClick={() => setConfirmOriginal(true)}>Review original replacement</Button>}
        <Button variant="ghost" disabled={busy} onClick={onClose}>Close</Button>
      </div>
    </div>
  </GooeyModal>;
}
