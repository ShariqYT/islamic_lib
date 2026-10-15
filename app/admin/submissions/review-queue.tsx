"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import * as Accordion from "@radix-ui/react-accordion";
import {
  CheckCircle2, ChevronDown, CircleAlert, Clock3, FileAudio, Headphones, Inbox, Info, LoaderCircle, MailCheck, MessageSquareWarning,
  PencilLine, PlayCircle, RefreshCw, Save, Stamp, UserRound, XCircle,
} from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { SelectField } from "@/app/ui/select";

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
  createdAt?: string;
  uploader: { _id: string; name: string; email: string };
  reviewer?: { _id: string; name: string } | null;
};
type QueueStatus = "PENDING" | "IN_REVIEW";

const catalogLanguages = ["Arabic", "Bengali", "English", "Malay", "Turkish", "Urdu", "Other"].map((language) => ({ value: language, label: language }));
const translationLanguages = [{ value: "", label: "Not specified" }, ...["English", "Hindi", "Urdu", "Bengali", "Other"].map((language) => ({ value: language, label: language }))];
const submittedFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function fetchQueue(status: QueueStatus, limit: number, signal?: AbortSignal) {
  const response = await fetch(`/api/admin/submissions?status=${status}&limit=${limit}`, { cache: "no-store", signal });
  const result: { items?: ReviewItem[]; total?: number; error?: string } = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Could not load submissions.");
  return { items: result.items ?? [], total: result.total ?? 0 };
}

export function ReviewQueue({ reviewerId, initialCounts }: { reviewerId: string; initialCounts: Record<QueueStatus, number> }) {
  const [status, setStatus] = useState<QueueStatus>("PENDING");
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [counts, setCounts] = useState(initialCounts);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emailProcessing, setEmailProcessing] = useState(false);

  const applyResults = useCallback((current: QueueStatus, list: { items: ReviewItem[]; total: number }, other: { total: number }) => {
    setItems(list.items);
    setCounts(current === "PENDING" ? { PENDING: list.total, IN_REVIEW: other.total } : { PENDING: other.total, IN_REVIEW: list.total });
  }, []);

  const load = useCallback(async () => {
    setError("");
    try {
      const other: QueueStatus = status === "PENDING" ? "IN_REVIEW" : "PENDING";
      const [list, otherList] = await Promise.all([fetchQueue(status, 25), fetchQueue(other, 1)]);
      applyResults(status, list, otherList);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load submissions.");
    } finally {
      setLoading(false);
    }
  }, [applyResults, status]);

  useEffect(() => {
    const controller = new AbortController();
    const other: QueueStatus = status === "PENDING" ? "IN_REVIEW" : "PENDING";
    Promise.all([fetchQueue(status, 25, controller.signal), fetchQueue(other, 1, controller.signal)])
      .then(([list, otherList]) => { if (!controller.signal.aborted) applyResults(status, list, otherList); })
      .catch((loadError: unknown) => { if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : "Could not load submissions."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applyResults, status]);

  function changeStatus(next: QueueStatus) {
    if (next === status) return;
    setLoading(true);
    setError("");
    setStatus(next);
  }

  async function processEmails() {
    setEmailProcessing(true);
    try {
      const response = await fetch("/api/admin/notifications/process-outbox", { method: "POST" });
      const result: { sent?: number; failed?: number; remaining?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not process queued emails.");
      showToast("Email batch complete", result.failed ? "warning" : "success", { description: `${result.sent ?? 0} sent · ${result.failed ?? 0} failed · ${result.remaining ?? 0} still queued` });
    } catch (processError) {
      showToast(processError instanceof Error ? processError.message : "Could not process queued emails.", "error");
    } finally {
      setEmailProcessing(false);
    }
  }

  return (
    <section className="admin-section" aria-label="Submission review queue">
      <div className="admin-queue-toolbar">
        <div className="ui-tabs-list" role="group" aria-label="Filter submissions">
          <button className="ui-tab" type="button" aria-pressed={status === "PENDING"} onClick={() => changeStatus("PENDING")}><Inbox size={15} aria-hidden="true" /> Waiting <span className="ui-tab-count">{counts.PENDING}</span></button>
          <button className="ui-tab" type="button" aria-pressed={status === "IN_REVIEW"} onClick={() => changeStatus("IN_REVIEW")}><Clock3 size={15} aria-hidden="true" /> In review <span className="ui-tab-count">{counts.IN_REVIEW}</span></button>
        </div>
        <div className="admin-queue-toolbar-actions">
          <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" onClick={() => void processEmails()} disabled={emailProcessing}>
            {emailProcessing ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <MailCheck size={14} aria-hidden="true" />} Send queued emails
          </button>
          <button className="ui-icon-btn" type="button" aria-label="Refresh queue" title="Refresh queue" onClick={() => { setLoading(true); void load(); }} disabled={loading}>
            <RefreshCw className={loading ? "ui-spinner" : undefined} size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>The queue could not be loaded</strong><p>{error}</p></div></div> : null}
      {loading && !items.length ? (
        <div className="admin-card-skeletons" aria-live="polite" aria-label="Loading the private queue">{Array.from({ length: 3 }, (_, index) => <span className="ui-skeleton" key={index} />)}</div>
      ) : items.length ? (
        <div className="admin-review-list" aria-busy={loading}>
          {items.map((item) => <ReviewCard key={item._id} item={item} reviewerId={reviewerId} onFinalized={load} />)}
        </div>
      ) : (
        <div className="ui-empty">
          <span className="ui-empty-icon"><CheckCircle2 size={24} aria-hidden="true" /></span>
          <h3>{status === "PENDING" ? "No submissions are waiting" : "Nothing is in review"}</h3>
          <p>{status === "PENDING" ? "New private uploads appear here as soon as their file checks pass." : "Start a review from the waiting list to claim it."}</p>
        </div>
      )}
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
  const [refineOpen, setRefineOpen] = useState(false);
  const [refinementLoaded, setRefinementLoaded] = useState(false);
  const [refinementLoading, setRefinementLoading] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"" | "preview" | "start" | "approve" | "reject" | "request_changes" | "refine">("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lyricsRef = useRef<HTMLTextAreaElement | null>(null);
  const translationRef = useRef<HTMLTextAreaElement | null>(null);
  const noteReady = note.trim().length >= 10;

  async function getPreview() {
    setPending("preview");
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
      setPending("");
    }
  }

  async function decide(action: "start" | "approve" | "reject" | "request_changes") {
    if (action === "approve" && !await confirmAction({ title: `Publish “${draft.title}”?`, description: "The recording, its metadata, and any lyrics are added to the public catalog straight away, and the submitter is notified.", confirmLabel: "Approve and publish" })) return;
    if (action === "reject" && !await confirmAction({ title: `Reject “${draft.title}”?`, description: "The submitter will receive your review note. A rejected submission can’t be reopened from this queue.", confirmLabel: "Reject submission", tone: "danger" })) return;
    setPending(action);
    setError("");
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
        showToast("Review assigned to you", "success", { description: "Listen to the private audio before deciding." });
        if (!audioUrl) void getPreview();
      } else {
        const labels = { approve: "Approved and published", reject: "Submission rejected", request_changes: "Changes requested" } as const;
        showToast(labels[action], action === "approve" ? "success" : "info", { description: `“${draft.title}” · the submitter has been notified.` });
        await onFinalized();
      }
    } catch (decisionError) {
      const message = decisionError instanceof Error ? decisionError.message : "Could not record this decision.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending("");
    }
  }

  async function refine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("refine");
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result: { changed?: boolean; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the refined details.");
      showToast(result.changed ? "Refinements saved" : "No changes to save", result.changed ? "success" : "info", result.changed ? { description: "They will be used when you approve this nasheed." } : undefined);
    } catch (refineError) {
      const errorMessage = refineError instanceof Error ? refineError.message : "Could not save the refined details.";
      setError(errorMessage);
      showToast(errorMessage, "error");
    } finally {
      setPending("");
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

  function toggleRefine(value: string) {
    const open = value === "refine";
    setRefineOpen(open);
    if (open && !refinementLoaded && !refinementLoading) void loadRefinement();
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

  const field = <K extends keyof typeof draft>(key: K) => (event: { currentTarget: { value: string } }) => {
    const value = event.currentTarget.value;
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <article className="ui-card admin-review-card" data-status={currentStatus}>
      <header className="admin-review-head">
        <span className="admin-review-art" aria-hidden="true">
          {artworkUrl ? <Image src={artworkUrl} alt="" width={64} height={64} unoptimized /> : <FileAudio size={24} />}
        </span>
        <div className="admin-review-title">
          <h2>{draft.title}</h2>
          <p>{draft.artistName} · {draft.language}{draft.albumTitle ? ` · ${draft.albumTitle}` : ""}</p>
        </div>
        <span className="ui-badge ui-badge-dot" data-tone={currentStatus === "IN_REVIEW" ? "info" : "warning"}>{currentStatus === "IN_REVIEW" ? "In review" : "Waiting"}</span>
      </header>

      <dl className="admin-meta-grid">
        <div><dt>Submitted by</dt><dd><UserRound size={13} aria-hidden="true" /> {item.uploader.name}<small>{item.uploader.email}</small></dd></div>
        {item.createdAt ? <div><dt>Submitted</dt><dd><time dateTime={item.createdAt}>{submittedFormatter.format(new Date(item.createdAt))}</time></dd></div> : null}
        <div><dt>Duration</dt><dd>{formatDuration(item.durationSeconds)}<small>Server-checked</small></dd></div>
        <div><dt>Offline listening</dt><dd><span className="ui-badge" data-tone={item.offlinePermissionDeclaration ? "success" : undefined}>{item.offlinePermissionDeclaration ? "Permitted" : "Not permitted"}</span></dd></div>
        {currentStatus === "IN_REVIEW" ? <div><dt>Reviewer</dt><dd>{isAssignedToMe ? "You" : item.reviewer?.name ?? "Another reviewer"}</dd></div> : null}
      </dl>

      {draft.description || draft.credits ? (
        <div className="admin-review-notes">
          {draft.description ? <p>{draft.description}</p> : null}
          {draft.credits ? <p><strong>Credits</strong> {draft.credits}</p> : null}
        </div>
      ) : null}

      <div className="admin-review-preview">
        {audioUrl ? (
          <audio ref={audioRef} className="admin-review-audio" controls preload="metadata" crossOrigin="anonymous" src={audioUrl}>Your browser does not support audio playback.</audio>
        ) : (
          <div className="admin-review-preview-empty"><Headphones size={18} aria-hidden="true" /><span>The private recording loads on demand through a short-lived link.</span></div>
        )}
        <div className="admin-review-preview-actions">
          <button className="ui-btn ui-btn-secondary" type="button" onClick={() => void getPreview()} disabled={pending !== ""}>
            {pending === "preview" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : audioUrl ? <RefreshCw size={15} aria-hidden="true" /> : <Headphones size={15} aria-hidden="true" />}
            {audioUrl ? "Refresh preview" : "Load private preview"}
          </button>
          {currentStatus === "PENDING" ? (
            <button className="ui-btn" type="button" onClick={() => void decide("start")} disabled={pending !== ""}>
              {pending === "start" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <PlayCircle size={15} aria-hidden="true" />} Start review
            </button>
          ) : null}
        </div>
      </div>

      {currentStatus === "IN_REVIEW" && isAssignedToMe ? (
        <div className="admin-review-decision">
          <Accordion.Root type="single" collapsible value={refineOpen ? "refine" : ""} onValueChange={toggleRefine} className="ui-accordion">
            <Accordion.Item value="refine" className="ui-accordion-item">
              <Accordion.Header className="ui-accordion-header">
                <Accordion.Trigger className="ui-accordion-trigger">
                  <span className="ui-accordion-icon"><PencilLine size={18} aria-hidden="true" /></span>
                  <span className="ui-accordion-copy"><strong>Refine metadata, lyrics, and translation</strong><small>Edits stay private and are carried into the catalog when you approve.</small></span>
                  <ChevronDown className="ui-accordion-chevron" size={18} aria-hidden="true" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="ui-accordion-content">
                <div className="ui-accordion-body">
                  {refinementLoading ? <p className="admin-inline-loading" aria-live="polite"><LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> Loading editable metadata and lyrics…</p> : null}
                  {refinementLoaded ? (
                    <form className="admin-form-grid" onSubmit={(event) => void refine(event)}>
                      <div className="ui-field"><label className="ui-label" htmlFor={`refine-title-${item._id}`}>Nasheed title</label><input className="ui-input" id={`refine-title-${item._id}`} value={draft.title} maxLength={180} required onChange={field("title")} /></div>
                      <div className="ui-field"><label className="ui-label" htmlFor={`refine-artist-${item._id}`}>Artist</label><input className="ui-input" id={`refine-artist-${item._id}`} value={draft.artistName} maxLength={120} required onChange={field("artistName")} /></div>
                      <div className="ui-field"><label className="ui-label" htmlFor={`refine-album-${item._id}`}>Album <small>Optional</small></label><input className="ui-input" id={`refine-album-${item._id}`} value={draft.albumTitle} maxLength={180} onChange={field("albumTitle")} /></div>
                      <div className="ui-field"><label className="ui-label" id={`refine-language-label-${item._id}`}>Language</label><SelectField aria-labelledby={`refine-language-label-${item._id}`} value={draft.language} onValueChange={(value) => setDraft((current) => ({ ...current, language: value }))} options={catalogLanguages} /></div>
                      <div className="ui-field"><label className="ui-label" htmlFor={`refine-transliteration-${item._id}`}>Transliteration <small>Optional</small></label><input className="ui-input" id={`refine-transliteration-${item._id}`} value={draft.transliteration} maxLength={300} onChange={field("transliteration")} /></div>
                      <div className="ui-field"><label className="ui-label" id={`refine-translation-language-label-${item._id}`}>Translation language</label><SelectField aria-labelledby={`refine-translation-language-label-${item._id}`} value={draft.translationLanguage} onValueChange={(value) => setDraft((current) => ({ ...current, translationLanguage: value }))} options={translationLanguages} /></div>
                      <div className="ui-field admin-form-wide"><label className="ui-label" htmlFor={`refine-description-${item._id}`}>Description</label><textarea className="ui-textarea" id={`refine-description-${item._id}`} rows={3} maxLength={4_000} value={draft.description} onChange={field("description")} /></div>
                      <div className="ui-field admin-form-wide"><label className="ui-label" htmlFor={`refine-credits-${item._id}`}>Credits</label><textarea className="ui-textarea" id={`refine-credits-${item._id}`} rows={2} maxLength={2_000} value={draft.credits} onChange={field("credits")} /></div>
                      <div className="ui-field admin-form-wide">
                        <div className="admin-field-head"><label className="ui-label" htmlFor={`refine-lyrics-${item._id}`}>Lyrics</label><button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={!audioUrl || pending !== ""} onClick={() => insertTimestamp("lyrics")}><Stamp size={14} aria-hidden="true" /> Stamp current time</button></div>
                        <textarea className="ui-textarea admin-mono" ref={lyricsRef} id={`refine-lyrics-${item._id}`} rows={7} maxLength={20_000} value={draft.lyrics} onChange={field("lyrics")} />
                        <p className="ui-hint">Select a lyric line, play the preview, and stamp the audio’s current position for manual sync.</p>
                      </div>
                      <div className="ui-field admin-form-wide">
                        <div className="admin-field-head"><label className="ui-label" htmlFor={`refine-translation-${item._id}`}>Translation</label><button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={!audioUrl || pending !== ""} onClick={() => insertTimestamp("translation")}><Stamp size={14} aria-hidden="true" /> Stamp current time</button></div>
                        <textarea className="ui-textarea admin-mono" ref={translationRef} id={`refine-translation-${item._id}`} rows={7} maxLength={20_000} value={draft.translation} onChange={field("translation")} />
                        <p className="ui-hint">Unstamped lines receive automatic timing on save; existing timestamps stay editable.</p>
                      </div>
                      <div className="admin-form-footer admin-form-wide">
                        <p className="ui-hint">Rights and offline permissions remain the submitter’s declarations.</p>
                        <button className="ui-btn" type="submit" disabled={pending !== ""}>{pending === "refine" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />} Save refinements</button>
                      </div>
                    </form>
                  ) : null}
                </div>
              </Accordion.Content>
            </Accordion.Item>
          </Accordion.Root>

          <div className="ui-field">
            <label className="ui-label" htmlFor={`review-note-${item._id}`}>Review note <small>{note.length.toLocaleString("en")} / 4,000 · required to reject or request changes</small></label>
            <textarea className="ui-textarea" id={`review-note-${item._id}`} rows={3} maxLength={4_000} value={note} placeholder="Explain your decision. The submitter sees this note." onChange={(event) => setNote(event.currentTarget.value)} />
          </div>
          <div className="admin-decision-bar">
            {!audioUrl ? <p className="ui-hint"><Info size={13} aria-hidden="true" /> Load the private preview and listen before approving.</p> : <p className="ui-hint"><CheckCircle2 size={13} aria-hidden="true" /> Preview loaded. Approving publishes immediately.</p>}
            <div className="admin-decision-actions">
              <button className="ui-btn ui-btn-danger-soft" type="button" disabled={pending !== "" || !noteReady} onClick={() => void decide("reject")} title={noteReady ? undefined : "Write a review note of at least 10 characters"}>
                {pending === "reject" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <XCircle size={15} aria-hidden="true" />} Reject
              </button>
              <button className="ui-btn ui-btn-secondary" type="button" disabled={pending !== "" || !noteReady} onClick={() => void decide("request_changes")} title={noteReady ? undefined : "Write a review note of at least 10 characters"}>
                {pending === "request_changes" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <MessageSquareWarning size={15} aria-hidden="true" />} Request changes
              </button>
              <button className="ui-btn ui-btn-success" type="button" disabled={pending !== "" || !audioUrl} onClick={() => void decide("approve")}>
                {pending === "approve" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />} Approve and publish
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {currentStatus === "IN_REVIEW" && !isAssignedToMe ? <div className="ui-alert" role="status"><Info size={17} aria-hidden="true" /><div><strong>Assigned to {item.reviewer?.name ?? "another reviewer"}</strong><p>Only the assigned reviewer can record a decision.</p></div></div> : null}
      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Something went wrong</strong><p>{error}</p></div></div> : null}
    </article>
  );
}

function formatDuration(duration?: number) {
  if (!duration) return "Not available";
  return `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`;
}
