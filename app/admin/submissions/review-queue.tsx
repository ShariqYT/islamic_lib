"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { showToast } from "@/app/ui/toast-viewport";

type ReviewItem = {
  _id: string;
  title: string;
  artistName: string;
  albumTitle?: string;
  language: string;
  transliteration?: string;
  description?: string;
  credits?: string;
  lyrics?: string;
  translation?: string;
  translationLanguage?: string;
  status: "PENDING" | "IN_REVIEW";
  offlinePermissionDeclaration?: boolean;
  durationSeconds?: number;
  uploader: { _id: string; name: string; email: string };
  reviewer?: { _id: string; name: string } | null;
};

export function ReviewQueue({ reviewerId }: { reviewerId: string }) {
  const [status, setStatus] = useState<"PENDING" | "IN_REVIEW">("PENDING");
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emailProcessing, setEmailProcessing] = useState(false);
  const [emailMessage, setEmailMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/submissions?status=${status}`, { cache: "no-store" });
      const result: { items?: ReviewItem[]; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load submissions.");
      setItems(result.items ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load submissions.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    let cancelled = false;
    async function fetchQueue() {
      try {
        const response = await fetch(`/api/admin/submissions?status=${status}`, { cache: "no-store" });
        const result: { items?: ReviewItem[]; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load submissions.");
        if (!cancelled) setItems(result.items ?? []);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load submissions.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchQueue();
    return () => { cancelled = true; };
  }, [status]);

  async function processEmails() {
    setEmailProcessing(true);
    setError("");
    setEmailMessage("");
    try {
      const response = await fetch("/api/admin/notifications/process-outbox", { method: "POST" });
      const result: { sent?: number; failed?: number; remaining?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not process queued emails.");
      setEmailMessage(`Email batch complete: ${result.sent ?? 0} sent, ${result.failed ?? 0} failed, ${result.remaining ?? 0} queued.`);
    } catch (processError) {
      setError(processError instanceof Error ? processError.message : "Could not process queued emails.");
    } finally {
      setEmailProcessing(false);
    }
  }

  return (
    <section className="review-queue" aria-label="Submission review queue">
      <div className="review-tabs" role="group" aria-label="Filter submissions">
        <button type="button" aria-pressed={status === "PENDING"} onClick={() => { setLoading(true); setError(""); setStatus("PENDING"); }}>Waiting</button>
        <button type="button" aria-pressed={status === "IN_REVIEW"} onClick={() => { setLoading(true); setError(""); setStatus("IN_REVIEW"); }}>In review</button>
        <button className="review-refresh" type="button" onClick={() => void processEmails()} disabled={emailProcessing}>{emailProcessing ? "Processing emails…" : "Process queued emails"}</button>
        <button className="review-refresh" type="button" onClick={() => { setLoading(true); setError(""); void load(); }} disabled={loading}>Refresh</button>
      </div>
      {emailMessage && <p className="form-message form-success" role="status">{emailMessage}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {loading ? <p className="library-empty" aria-live="polite">Loading the private queue…</p> : items.length ? (
        <div className="review-card-list">
          {items.map((item) => <ReviewCard key={item._id} item={item} reviewerId={reviewerId} onFinalized={load} />)}
        </div>
      ) : <div className="catalog-empty review-empty"><span className="empty-label">QUEUE CLEAR</span><h2>No submissions here.</h2><p>New private uploads will appear when their file checks pass.</p></div>}
    </section>
  );
}

function ReviewCard({ item, reviewerId, onFinalized }: {
  item: ReviewItem;
  reviewerId: string;
  onFinalized: () => Promise<void>;
}) {
  const [draft, setDraft] = useState({
    title: item.title,
    artistName: item.artistName,
    albumTitle: item.albumTitle ?? "",
    language: item.language,
    transliteration: item.transliteration ?? "",
    description: item.description ?? "",
    credits: item.credits ?? "",
    lyrics: item.lyrics ?? "",
    translation: item.translation ?? "",
    translationLanguage: item.translationLanguage ?? "",
  });
  const [currentStatus, setCurrentStatus] = useState(item.status);
  const [isAssignedToMe, setIsAssignedToMe] = useState(item.reviewer?._id === reviewerId);
  const [audioUrl, setAudioUrl] = useState("");
  const [artworkUrl, setArtworkUrl] = useState("");
  const [refinementLoaded, setRefinementLoaded] = useState(false);
  const [refinementLoading, setRefinementLoading] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lyricsRef = useRef<HTMLTextAreaElement | null>(null);
  const translationRef = useRef<HTMLTextAreaElement | null>(null);

  async function getPreview() {
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/preview`, { cache: "no-store" });
      const result: { audioUrl?: string; artworkUrl?: string; error?: string } = await response.json();
      if (!response.ok || !result.audioUrl) throw new Error(result.error ?? "Could not prepare the private preview.");
      setAudioUrl(result.audioUrl);
      setArtworkUrl(result.artworkUrl ?? "");
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : "Could not prepare the private preview.");
    } finally {
      setPending(false);
    }
  }

  async function decide(action: "start" | "approve" | "reject" | "request_changes") {
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(action === "approve" && note.trim() ? { reviewNote: note } : {}), ...(["reject", "request_changes"].includes(action) ? { reviewNote: note } : {}) }),
      });
      const result: { error?: string; status?: string; trackSlug?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not record this decision.");
      if (action === "start") {
        setCurrentStatus("IN_REVIEW");
        setIsAssignedToMe(true);
        setMessage("Review assigned to you. Listen to the private audio before deciding.");
      } else {
        setMessage(result.status === "APPROVED" ? "Approved and published." : "Decision saved.");
        await onFinalized();
      }
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : "Could not record this decision.");
    } finally {
      setPending(false);
    }
  }

  async function refine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result: { changed?: boolean; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the refined details.");
      const savedMessage = result.changed ? "Refinements saved. They will be used when you approve this nasheed." : "No changes to save.";
      setMessage(savedMessage);
      showToast(savedMessage, "success");
    } catch (refineError) {
      const errorMessage = refineError instanceof Error ? refineError.message : "Could not save the refined details.";
      setError(errorMessage);
      showToast(errorMessage, "error");
    } finally {
      setPending(false);
    }
  }

  async function loadRefinement() {
    setRefinementLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/review`, { cache: "no-store" });
      const result: Partial<typeof draft> & { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load the editable details.");
      setDraft((current) => ({ ...current, ...result }));
      setRefinementLoaded(true);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the editable details.");
    } finally {
      setRefinementLoading(false);
    }
  }

  function insertTimestamp(field: "lyrics" | "translation") {
    const target = field === "lyrics" ? lyricsRef.current : translationRef.current;
    const seconds = audioRef.current?.currentTime;
    if (!target || seconds === undefined) return;
    const value = draft[field];
    const start = target.selectionStart;
    const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
    const currentStamp = /^\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\]\s*/u.exec(value.slice(lineStart));
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds) % 60;
    const milliseconds = String(Math.floor(seconds * 1_000) % 1_000).padStart(3, "0");
    const insertion = `[${minutes}:${String(remainingSeconds).padStart(2, "0")}.${milliseconds}] `;
    const replaceEnd = lineStart + (currentStamp?.[0].length ?? 0);
    const next = `${value.slice(0, lineStart)}${insertion}${value.slice(replaceEnd)}`;
    setDraft((current) => ({ ...current, [field]: next }));
    requestAnimationFrame(() => {
      target.focus();
      target.setSelectionRange(lineStart + insertion.length, lineStart + insertion.length);
    });
  }

  return (
    <article className="review-card">
      <div className="review-card-top">
        <div><p className="eyebrow">{draft.artistName} · {draft.language}</p><h2>{draft.title}</h2>
          {draft.albumTitle && <p className="track-meta">{draft.albumTitle}</p>}
        </div>
        <span className={`status-pill status-${currentStatus.toLowerCase()}`}>{currentStatus.replaceAll("_", " ")}</span>
      </div>
      <p className="review-uploader">Submitted by {item.uploader.name} · {item.uploader.email}</p>
      <p className="review-uploader">Offline listening permission: {item.offlinePermissionDeclaration ? "granted by submitter" : "not granted"}</p>
      {draft.description && <p className="review-description">{draft.description}</p>}
      {draft.credits && <p className="review-description"><strong>Credits:</strong> {draft.credits}</p>}
      <p className="review-duration">Server-checked duration: {formatDuration(item.durationSeconds)}</p>
      <div className="review-actions">
        <button className="button button-outline" type="button" onClick={getPreview} disabled={pending}>
          {audioUrl ? "Refresh private preview" : "Load private preview"}
        </button>
        {currentStatus === "PENDING" && <button className="button button-dark" type="button" onClick={() => void decide("start")} disabled={pending}>Start review</button>}
      </div>
      {audioUrl && <audio ref={audioRef} className="review-audio" controls preload="metadata" crossOrigin="anonymous" src={audioUrl}>Your browser does not support audio playback.</audio>}
      {artworkUrl && <figure className="review-artwork"><Image src={artworkUrl} alt={`Submitted cover artwork for ${item.title}`} width={560} height={560} unoptimized /><figcaption>Private cover artwork preview</figcaption></figure>}
      {currentStatus === "IN_REVIEW" && isAssignedToMe && <div className="review-decision">
        <details className="review-refine-details" onToggle={(event) => { if (event.currentTarget.open && !refinementLoaded && !refinementLoading) void loadRefinement(); }}>
          <summary>Refine metadata, lyrics, and translation</summary>
          {refinementLoading && <p className="review-uploader" aria-live="polite">Loading editable metadata and lyrics…</p>}
          {refinementLoaded && <form className="review-refine-form" onSubmit={(event) => void refine(event)}>
            <p className="field-hint">These edits are saved to the private submission and carried into the catalog when approved. Rights and offline permissions remain the submitter’s declarations.</p>
            <div className="review-refine-grid">
              <label htmlFor={`refine-title-${item._id}`}>Nasheed title<input id={`refine-title-${item._id}`} value={draft.title} maxLength={180} required onChange={(event) => setDraft((value) => ({ ...value, title: event.currentTarget.value }))} /></label>
              <label htmlFor={`refine-artist-${item._id}`}>Artist<input id={`refine-artist-${item._id}`} value={draft.artistName} maxLength={120} required onChange={(event) => setDraft((value) => ({ ...value, artistName: event.currentTarget.value }))} /></label>
              <label htmlFor={`refine-album-${item._id}`}>Album <span className="field-hint">optional</span><input id={`refine-album-${item._id}`} value={draft.albumTitle} maxLength={180} onChange={(event) => setDraft((value) => ({ ...value, albumTitle: event.currentTarget.value }))} /></label>
              <label htmlFor={`refine-language-${item._id}`}>Language<select id={`refine-language-${item._id}`} value={draft.language} onChange={(event) => setDraft((value) => ({ ...value, language: event.currentTarget.value }))}>{["Arabic", "Bengali", "English", "Malay", "Turkish", "Urdu", "Other"].map((language) => <option key={language}>{language}</option>)}</select></label>
              <label htmlFor={`refine-transliteration-${item._id}`}>Transliteration<input id={`refine-transliteration-${item._id}`} value={draft.transliteration} maxLength={300} onChange={(event) => setDraft((value) => ({ ...value, transliteration: event.currentTarget.value }))} /></label>
              <label htmlFor={`refine-translation-language-${item._id}`}>Translation language<select id={`refine-translation-language-${item._id}`} value={draft.translationLanguage} onChange={(event) => setDraft((value) => ({ ...value, translationLanguage: event.currentTarget.value }))}><option value="">Not specified</option>{["English", "Hindi", "Urdu", "Bengali", "Other"].map((language) => <option key={language}>{language}</option>)}</select></label>
              <label className="review-refine-wide" htmlFor={`refine-description-${item._id}`}>Description<textarea id={`refine-description-${item._id}`} rows={3} maxLength={4_000} value={draft.description} onChange={(event) => setDraft((value) => ({ ...value, description: event.currentTarget.value }))} /></label>
              <label className="review-refine-wide" htmlFor={`refine-credits-${item._id}`}>Credits<textarea id={`refine-credits-${item._id}`} rows={2} maxLength={2_000} value={draft.credits} onChange={(event) => setDraft((value) => ({ ...value, credits: event.currentTarget.value }))} /></label>
              <label className="review-refine-wide" htmlFor={`refine-lyrics-${item._id}`}>Lyrics<textarea ref={lyricsRef} id={`refine-lyrics-${item._id}`} rows={7} maxLength={20_000} value={draft.lyrics} onChange={(event) => setDraft((value) => ({ ...value, lyrics: event.currentTarget.value }))} /></label>
              <div className="review-refine-wide review-timestamp-tools"><span>For manual sync, select a lyric line and stamp the audio’s current position.</span><button className="button button-outline" type="button" disabled={!audioUrl || pending} onClick={() => insertTimestamp("lyrics")}>Insert current timestamp</button></div>
              <label className="review-refine-wide" htmlFor={`refine-translation-${item._id}`}>Translation<textarea ref={translationRef} id={`refine-translation-${item._id}`} rows={7} maxLength={20_000} value={draft.translation} onChange={(event) => setDraft((value) => ({ ...value, translation: event.currentTarget.value }))} /></label>
              <div className="review-refine-wide review-timestamp-tools"><span>Unstamped lines receive automatic timing on save; existing timestamps remain editable.</span><button className="button button-outline" type="button" disabled={!audioUrl || pending} onClick={() => insertTimestamp("translation")}>Insert current timestamp</button></div>
            </div>
            <button className="button button-dark" type="submit" disabled={pending}>{pending ? "Saving refinements…" : "Save refinements"}<span aria-hidden="true">→</span></button>
          </form>}
        </details>
        <label htmlFor={`review-note-${item._id}`}>Review note <span className="field-hint">required for rejection or changes</span></label>
        <textarea id={`review-note-${item._id}`} rows={3} maxLength={4_000} value={note} onChange={(event) => setNote(event.currentTarget.value)} />
        <div className="review-actions">
          <button className="button button-dark" type="button" disabled={pending || !audioUrl} onClick={() => void decide("approve")}>Approve and publish</button>
          <button className="button button-outline" type="button" disabled={pending || note.trim().length < 10} onClick={() => void decide("request_changes")}>Request changes</button>
          <button className="button button-outline" type="button" disabled={pending || note.trim().length < 10} onClick={() => void decide("reject")}>Reject</button>
        </div>
      </div>}
      {currentStatus === "IN_REVIEW" && !isAssignedToMe && <p className="review-uploader">Assigned to {item.reviewer?.name ?? "another reviewer"}.</p>}
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
    </article>
  );
}

function formatDuration(duration?: number) {
  if (!duration) return "not available";
  return `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`;
}
