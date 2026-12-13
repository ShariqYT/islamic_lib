"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import * as Progress from "@radix-ui/react-progress";
import { FileAudio, ImageIcon, ImageOff, LoaderCircle, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";

type MediaSubject = "submissions" | "tracks";
type MediaKind = "artwork" | "audio";

const artworkTypes = ["image/jpeg", "image/png", "image/webp"];
const audioTypes = ["audio/aac", "audio/flac", "audio/mp4", "audio/mpeg", "audio/ogg", "audio/wav", "audio/webm"];
const audioTypeByExtension: Record<string, string> = { aac: "audio/aac", flac: "audio/flac", m4a: "audio/mp4", mp4: "audio/mp4", mp3: "audio/mpeg", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", webm: "audio/webm" };

export type MediaChange =
  | { kind: "artwork"; previewUrl: string | null; removed?: boolean }
  | { kind: "audio"; previewUrl: string | null; durationSeconds?: number };

function contentTypeFor(file: File, kind: MediaKind) {
  if (kind === "artwork") return artworkTypes.includes(file.type) ? file.type : "";
  if (audioTypes.includes(file.type)) return file.type;
  if (file.type === "audio/x-m4a") return "audio/mp4";
  if (file.type === "audio/x-wav" || file.type === "audio/wave") return "audio/wav";
  if (file.type === "audio/mp3") return "audio/mpeg";
  return audioTypeByExtension[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? "";
}

async function postMedia<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/admin/media", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(result.error ?? "The file could not be updated.");
  return result;
}

function uploadWithProgress(url: string, file: File, contentType: string, onProgress: (ratio: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", contentType);
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error("The upload was rejected by storage.")));
    request.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
    request.send(file);
  });
}

/**
 * Replace or remove cover art, and replace the recording, for a submission or catalog track.
 * Files are uploaded privately, verified on the server, and the previous file is deleted from storage.
 */
export function MediaManager({ subject, id, title, artworkUrl, hasArtwork, allowAudio = true, disabled = false, onChanged }: {
  subject: MediaSubject;
  id: string;
  title: string;
  artworkUrl?: string | null;
  hasArtwork: boolean;
  allowAudio?: boolean;
  disabled?: boolean;
  onChanged?: (change: MediaChange) => void;
}) {
  const artworkInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"" | MediaKind | "remove">("");
  const [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState<string | null>(artworkUrl ?? null);
  const [artworkPresent, setArtworkPresent] = useState(hasArtwork);

  async function replace(kind: MediaKind, file: File | undefined) {
    if (!file) return;
    const contentType = contentTypeFor(file, kind);
    if (!contentType) {
      showToast(kind === "artwork" ? "Use a JPEG, PNG, or WebP image." : "Use an MP3, M4A, AAC, FLAC, OGG, WAV, or WebM file.", "error");
      return;
    }
    const limit = kind === "artwork" ? 5 * 1024 * 1024 : 100 * 1024 * 1024;
    if (file.size > limit) {
      showToast(kind === "artwork" ? "Artwork must be smaller than 5 MB." : "Audio must be smaller than 100 MB.", "error");
      return;
    }
    setBusy(kind);
    setProgress(0);
    try {
      const ticket = await postMedia<{ uploadUrl: string; stagingKey: string }>({ action: "upload-url", subject, id, kind, contentType, sizeBytes: file.size });
      await uploadWithProgress(ticket.uploadUrl, file, contentType, setProgress);
      const result = await postMedia<{ previewUrl: string | null; durationSeconds?: number; cleanupFailures?: number }>({ action: "complete", subject, id, kind, contentType, sizeBytes: file.size, stagingKey: ticket.stagingKey });
      if (kind === "artwork") {
        setPreview(result.previewUrl);
        setArtworkPresent(true);
        onChanged?.({ kind: "artwork", previewUrl: result.previewUrl });
      } else {
        onChanged?.({ kind: "audio", previewUrl: result.previewUrl, durationSeconds: result.durationSeconds });
      }
      showToast(kind === "artwork" ? "Cover art replaced" : "Recording replaced", "success", {
        description: result.cleanupFailures ? "The previous file could not be deleted yet. Automatic maintenance is disabled; run maintenance manually to retry." : `${title} · the previous file was removed from storage.`,
      });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "The file could not be updated.", "error");
    } finally {
      setBusy("");
      setProgress(0);
      if (artworkInput.current) artworkInput.current.value = "";
      if (audioInput.current) audioInput.current.value = "";
    }
  }

  async function removeArtwork() {
    if (!await confirmAction({
      title: "Remove the cover art?",
      description: "The image is deleted from storage. Listeners will see the generated placeholder artwork instead.",
      confirmLabel: "Remove cover art",
      tone: "danger",
    })) return;
    setBusy("remove");
    try {
      await postMedia({ action: "remove-artwork", subject, id });
      setPreview(null);
      setArtworkPresent(false);
      onChanged?.({ kind: "artwork", previewUrl: null, removed: true });
      showToast("Cover art removed", "success", { description: `${title} · deleted from storage.` });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "The cover art could not be removed.", "error");
    } finally {
      setBusy("");
    }
  }

  const locked = disabled || busy !== "";

  return (
    <div className="admin-media-manager">
      <div className="admin-media-art">
        <span className="admin-media-thumb" aria-hidden="true">
          {preview ? <Image src={preview} alt="" width={84} height={84} unoptimized /> : artworkPresent ? <ImageIcon size={24} /> : <ImageOff size={24} />}
        </span>
        <div className="admin-media-copy">
          <strong>Cover art</strong>
          <small>{!artworkPresent && <small>No cover art — a placeholder is shown.</small>}<small>Recommended: 1200 × 1200 px (1:1). Smaller images are accepted and may look less sharp. JPEG, PNG, or WebP up to 5 MB.</small></small>
          <div className="admin-media-actions">
            <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={locked} onClick={() => artworkInput.current?.click()}>
              {busy === "artwork" ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : artworkPresent ? <RefreshCw size={14} aria-hidden="true" /> : <UploadCloud size={14} aria-hidden="true" />}
              {artworkPresent ? "Replace" : "Upload"}
            </button>
            {artworkPresent ? (
              <button className="ui-btn ui-btn-danger-soft ui-btn-sm" type="button" disabled={locked} onClick={() => void removeArtwork()}>
                {busy === "remove" ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <Trash2 size={14} aria-hidden="true" />} Remove
              </button>
            ) : null}
          </div>
        </div>
        <input ref={artworkInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" tabIndex={-1} aria-label={`Choose new cover art for ${title}`} onChange={(event) => void replace("artwork", event.currentTarget.files?.[0])} />
      </div>
      {allowAudio ? (
        <div className="admin-media-art">
          <span className="admin-media-thumb admin-media-thumb-audio" aria-hidden="true"><FileAudio size={24} /></span>
          <div className="admin-media-copy">
            <strong>Recording</strong>
            <small>Replace the audio file. Duration is re-checked on the server.</small>
            <div className="admin-media-actions">
              <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={locked} onClick={() => audioInput.current?.click()}>
                {busy === "audio" ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <UploadCloud size={14} aria-hidden="true" />} Replace audio
              </button>
            </div>
          </div>
          <input ref={audioInput} className="visually-hidden" type="file" accept="audio/*,.mp3,.m4a,.aac,.flac,.ogg,.opus,.wav,.webm" tabIndex={-1} aria-label={`Choose a new recording for ${title}`} onChange={(event) => void replace("audio", event.currentTarget.files?.[0])} />
        </div>
      ) : null}
      {busy === "artwork" || busy === "audio" ? (
        <div className="admin-media-progress" role="status" aria-live="polite">
          <span>{progress < 1 ? `Uploading ${busy === "audio" ? "recording" : "cover art"}… ${Math.round(progress * 100)}%` : "Verifying the file…"}</span>
          <Progress.Root className="ui-progress" value={Math.round(progress * 100)} data-state={progress >= 1 ? "indeterminate" : undefined}>
            <Progress.Indicator className="ui-progress-indicator" style={{ width: `${Math.max(4, Math.round(progress * 100))}%` }} />
          </Progress.Root>
        </div>
      ) : null}
    </div>
  );
}
