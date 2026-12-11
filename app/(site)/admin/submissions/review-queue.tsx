"use client";
import { Toggle } from "@/app/ui/toggle";
import { useI18n } from "@/app/ui/i18n";

import { Checkbox } from "@/app/ui/checkbox";


import Image from "next/image";
import { InstrumentationSelect, MoodPicker } from "@/app/ui/sound-fields";
import { RecordingTypeSelect } from "@/app/ui/recording-type-select";
import type { RecordingType } from "@/lib/catalog/recording-type";
import type { Mood } from "@/lib/catalog/sound";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import * as Accordion from "@radix-ui/react-accordion";
import {
  Ban, CheckCircle2, ChevronDown, CircleAlert, Clock3, ExternalLink, FileAudio, Headphones, Inbox, Info, LoaderCircle, MailCheck, MessageSquareWarning,
  PencilLine, PlayCircle, RefreshCw, Save, Search, Stamp, Trash2, UserRound, X, XCircle,
} from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { SelectField } from "@/app/ui/select";
import { PaginationButtons } from "@/app/ui/pagination-buttons";
import { MediaManager, type MediaChange } from "@/app/(site)/admin/media-manager";

type QueueStatus = "PENDING" | "IN_REVIEW" | "CHANGES_REQUESTED" | "REJECTED" | "APPROVED";
type ReviewItem = {
  _id: string;
  title: string;
  artistName: string;
  albumTitle?: string;
  language: string;
  transliteration?: string;
  description?: string;
  credits?: string;
  recordingType?: RecordingType;
  status: QueueStatus;
  offlinePermissionDeclaration?: boolean;
  downloadPermissionDeclaration?: boolean;
  durationSeconds?: number;
  hasArtwork?: boolean;
  reviewNote?: string;
  reviewedAt?: string;
  createdAt?: string;
  uploader: { _id: string; name: string; email: string } | null;
  reviewer?: { _id: string; name: string } | null;
  publishedTrack?: { id: string; slug: string; status: string; title: string } | null;
};
type Draft = {
  title: string;
  artistName: string;
  albumTitle: string;
  language: string;
  transliteration: string;
  description: string;
  credits: string;
  lyrics: string;
  translation: string;
  translationLanguage: string;
  recordingType: RecordingType;
  offlinePermissionDeclaration: boolean;
  downloadPermissionDeclaration: boolean;
  instrumentation: string;
  moods: Mood[];
};

const PAGE_SIZE = 10;
const tabs: Array<{ status: QueueStatus; label: string; icon: typeof Inbox }> = [
  { status: "PENDING", label: "Waiting", icon: Inbox },
  { status: "IN_REVIEW", label: "In review", icon: Clock3 },
  { status: "CHANGES_REQUESTED", label: "Changes requested", icon: MessageSquareWarning },
  { status: "REJECTED", label: "Rejected", icon: Ban },
  { status: "APPROVED", label: "Approved", icon: CheckCircle2 },
];
const statusBadges: Record<QueueStatus, { label: string; tone?: string }> = {
  PENDING: { label: "Waiting", tone: "warning" },
  IN_REVIEW: { label: "In review", tone: "info" },
  CHANGES_REQUESTED: { label: "Changes requested", tone: "warning" },
  REJECTED: { label: "Rejected", tone: "danger" },
  APPROVED: { label: "Approved", tone: "success" },
};
const editableStatuses: readonly QueueStatus[] = ["PENDING", "IN_REVIEW", "CHANGES_REQUESTED"];
const catalogLanguages = ["Arabic", "Bengali", "English", "Malay", "Turkish", "Urdu", "Other"].map((language) => ({ value: language, label: language }));
const translationLanguages = [{ value: "", label: "Not specified" }, ...["English", "Hindi", "Urdu", "Bengali", "Other"].map((language) => ({ value: language, label: language }))];
const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const emptyCounts: Record<QueueStatus, number> = { PENDING: 0, IN_REVIEW: 0, CHANGES_REQUESTED: 0, REJECTED: 0, APPROVED: 0 };

type QueueResult = { items: ReviewItem[]; total: number; pages: number; counts: Record<QueueStatus, number> };

async function fetchQueue(status: QueueStatus, page: number, q: string, signal?: AbortSignal): Promise<QueueResult> {
  const params = new URLSearchParams({ status, page: String(page), limit: String(PAGE_SIZE) });
  if (q) params.set("q", q);
  const response = await fetch(`/api/admin/submissions?${params}`, { cache: "no-store", signal });
  const result: Partial<QueueResult> & { error?: string } = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Could not load submissions.");
  return { items: result.items ?? [], total: result.total ?? 0, pages: result.pages ?? 1, counts: { ...emptyCounts, ...result.counts } };
}

export function ReviewQueue({ reviewerId, canManageCatalog, initialCounts }: {
  reviewerId: string;
  canManageCatalog: boolean;
  initialCounts: Partial<Record<QueueStatus, number>>;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<QueueStatus>("PENDING");
  const [page, setPage] = useState(1);
  const [queryDraft, setQueryDraft] = useState("");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<QueueResult>({ items: [], total: 0, pages: 1, counts: { ...emptyCounts, ...initialCounts } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emailProcessing, setEmailProcessing] = useState(false);
  const [bulkApproving, setBulkApproving] = useState(false);
  const listTop = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const next = await fetchQueue(status, page, query);
      if (!next.items.length && page > 1 && next.total > 0) {
        setPage(Math.max(1, next.pages));
        return;
      }
      setResult(next);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load submissions.");
    } finally {
      setLoading(false);
    }
  }, [page, query, status]);

  useEffect(() => {
    const controller = new AbortController();
    fetchQueue(status, page, query, controller.signal)
      .then((next) => { if (!controller.signal.aborted) setResult(next); })
      .catch((loadError: unknown) => { if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : "Could not load submissions."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, query, status]);

  useEffect(() => {
    const refresh = () => { if (!bulkApproving) void load(); };
    window.addEventListener("islamiclib:return-visible", refresh);
    return () => window.removeEventListener("islamiclib:return-visible", refresh);
  }, [load, bulkApproving]);

  async function changed() {
    await load();
    router.refresh();
  }

  function claimed() {
    router.refresh();
    // Keep the just-claimed card open for review, but refresh the queue badges.
    void fetchQueue(status, page, query).then((next) => setResult((current) => ({ ...current, counts: next.counts }))).catch(() => undefined);
  }

  function changeStatus(next: QueueStatus) {
    if (next === status) return;
    setLoading(true);
    setError("");
    setPage(1);
    setStatus(next);
  }

  function changePage(next: number) {
    setLoading(true);
    setPage(next);
    listTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setQuery(queryDraft.trim());
  }

  async function processEmails() {
    setEmailProcessing(true);
    try {
      const response = await fetch("/api/admin/notifications/process-outbox", { method: "POST" });
      const outcome: { sent?: number; failed?: number; remaining?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(outcome.error ?? "Could not process queued emails.");
      showToast("Email batch complete", outcome.failed ? "warning" : "success", { description: `${outcome.sent ?? 0} sent · ${outcome.failed ?? 0} failed · ${outcome.remaining ?? 0} still queued` });
    } catch (processError) {
      showToast(processError instanceof Error ? processError.message : "Could not process queued emails.", "error");
    } finally {
      setEmailProcessing(false);
    }
  }

  async function approveAll() {
    setBulkApproving(true);
    const batchId = Array.from(crypto.getRandomValues(new Uint8Array(12)), value => value.toString(16).padStart(2, "0")).join("");
    let approved = 0;
    let failed = 0;
    let began = false;
    try {
      const candidates: ReviewItem[] = [];
      for (const queueStatus of ["PENDING", "IN_REVIEW"] as const) {
        let currentPage = 1;
        let lastPage = 1;
        do {
          const list = await fetchQueue(queueStatus, currentPage, "");
          candidates.push(...list.items.filter(item => queueStatus === "PENDING" || item.reviewer?._id === reviewerId));
          lastPage = list.pages;
          currentPage += 1;
        } while (currentPage <= lastPage);
      }
      const unique = [...new Map(candidates.map(item => [item._id, item])).values()];
      if (!unique.length) { showToast("No eligible submissions", "info"); return; }
      if (!await confirmAction({ title: `Approve ${unique.length} submissions?`, description: "This publishes every waiting submission and every submission assigned to you in review. You are responsible for checking their content and rights first. Submissions assigned to other reviewers are skipped.", confirmLabel: "Approve and publish", tone: "warning" })) return;
      began = true;
      for (const item of unique) {
        try {
          const url = `/api/admin/submissions/${item._id}/review`;
          const send = async (body: object) => {
            const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            if (!response.ok) throw new Error("Review failed");
          };
          if (item.status === "PENDING") await send({ action: "start" });
          await send({ action: "approve", emailBatchId: batchId });
          approved += 1;
        } catch { failed += 1; }
      }
      showToast("Bulk approval finished", failed ? "warning" : "success", { description: `${approved} approved · ${failed} skipped or failed. Refresh the queue to review any remaining items.` });
    } catch (bulkError) {
      showToast(bulkError instanceof Error ? bulkError.message : "Could not load submissions.", "error");
    } finally {
      if (began) {
        try {
          const response = await fetch("/api/notifications/bulk-finalize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ batchId, type: "approval" }) });
          if (!response.ok) throw new Error("Could not release batch email");
        } catch { showToast("Approval emails remain queued", "warning", { description: "Approvals are saved. Process eligible queued emails manually; automatic maintenance is disabled." }); }
        await load();
        router.refresh();
      }
      setBulkApproving(false);
    }
  }

  const { items, counts, total, pages } = result;
  const emptyCopy: Record<QueueStatus, [string, string]> = {
    PENDING: ["No submissions are waiting", "New private uploads appear here as soon as their file checks pass."],
    IN_REVIEW: ["Nothing is in review", "Start a review from the waiting list to claim it."],
    CHANGES_REQUESTED: ["No submissions are waiting on their creators", "When you request changes, the submission waits here until the uploader responds."],
    REJECTED: ["No rejected submissions", "Rejected uploads are listed here; their audio and cover art are already deleted from storage."],
    APPROVED: ["No approved submissions yet", "Approved submissions remain here as review history, even if a recording is later removed."],
  };

  return (
    <section className="admin-section" aria-label="Submission review queue">
      <div className="admin-queue-toolbar">
        <div className="ui-tabs-list admin-review-tabs" role="group" aria-label="Filter submissions">
          {tabs.map(({ status: tabStatus, label, icon: Icon }) => (
            <Toggle key={tabStatus} className="ui-tab" type="button" pressed={status === tabStatus} onClick={() => changeStatus(tabStatus)}>
              <Icon size={15} aria-hidden="true" /> {label} <span className="ui-tab-count">{counts[tabStatus].toLocaleString("en")}</span>
            </Toggle>
          ))}
        </div>
        <div className="admin-queue-toolbar-actions">
          <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" onClick={() => void approveAll()} disabled={bulkApproving || loading}>{bulkApproving ? "Approving…" : "Approve all eligible"}</button>
          <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" onClick={() => void processEmails()} disabled={emailProcessing || bulkApproving}>
            {emailProcessing ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <MailCheck size={14} aria-hidden="true" />} Send queued emails
          </button>
          <button className="ui-icon-btn" type="button" aria-label="Refresh queue" title="Refresh queue" onClick={() => { setLoading(true); void load(); }} disabled={loading}>
            <RefreshCw className={loading ? "ui-spinner" : undefined} size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <form className="ui-card admin-filter-bar" role="search" onSubmit={search}>
        <label className="visually-hidden" htmlFor="review-search">Search submissions</label>
        <span className="ui-input-icon admin-filter-search">
          <Search size={16} aria-hidden="true" />
          <input id="review-search" className="ui-input" type="search" value={queryDraft} maxLength={120} placeholder="Search by title, artist, or album" onChange={(event) => setQueryDraft(event.currentTarget.value)} />
        </span>
        <button className="ui-btn" type="submit"><Search size={15} aria-hidden="true" /> Search</button>
        {query ? <button className="ui-btn ui-btn-ghost" type="button" onClick={() => { setLoading(true); setQueryDraft(""); setQuery(""); setPage(1); }}><X size={15} aria-hidden="true" /> Clear</button> : null}
      </form>

      <div ref={listTop} className="admin-review-summary" aria-live="polite">
        <strong>{total.toLocaleString("en")}</strong> {total === 1 ? "submission" : "submissions"}{query ? ` matching “${query}”` : ""} · {tabs.find((tab) => tab.status === status)?.label.toLowerCase()}
      </div>

      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>The queue could not be loaded</strong><p>{error}</p></div></div> : null}
      {loading && !items.length ? (
        <div className="admin-card-skeletons" aria-live="polite" aria-label="Loading submissions">{Array.from({ length: 3 }, (_, index) => <span className="ui-skeleton" key={index} />)}</div>
      ) : items.length ? (
        <div className="admin-review-list" aria-busy={loading || bulkApproving}>
          {items.map((item) => <ReviewCard key={`${item._id}-${item.status}`} item={item} reviewerId={reviewerId} canManageCatalog={canManageCatalog} onChanged={changed} onClaimed={claimed} />)}
        </div>
      ) : (
        <div className="ui-empty">
          <span className="ui-empty-icon"><CheckCircle2 size={24} aria-hidden="true" /></span>
          <h3>{query ? "No submissions match" : emptyCopy[status][0]}</h3>
          <p>{query ? "Try another title, artist, or album." : emptyCopy[status][1]}</p>
        </div>
      )}
      <PaginationButtons page={page} pages={pages} label="Submission" total={total} noun={["submission", "submissions"]} disabled={loading} onPageChange={changePage} />
    </section>
  );
}

function ReviewCard({ item, reviewerId, canManageCatalog, onChanged, onClaimed }: {
  item: ReviewItem;
  reviewerId: string;
  canManageCatalog: boolean;
  onChanged: () => Promise<void>;
  onClaimed: () => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Draft>({
    title: item.title,
    artistName: item.artistName,
    albumTitle: item.albumTitle ?? "",
    language: item.language,
    transliteration: item.transliteration ?? "",
    description: item.description ?? "",
    credits: item.credits ?? "",
    lyrics: "",
    translation: "",
    translationLanguage: "",
    recordingType: item.recordingType ?? "NASHEED",
    offlinePermissionDeclaration: item.offlinePermissionDeclaration === true,
    downloadPermissionDeclaration: item.downloadPermissionDeclaration === true,
    instrumentation: "",
    moods: [],
  });
  const [currentStatus, setCurrentStatus] = useState<QueueStatus>(item.status);
  const [isAssignedToMe, setIsAssignedToMe] = useState(item.reviewer?._id === reviewerId);
  const [audioUrl, setAudioUrl] = useState("");
  const [artworkUrl, setArtworkUrl] = useState("");
  const [hasArtwork, setHasArtwork] = useState(Boolean(item.hasArtwork));
  const [durationSeconds, setDurationSeconds] = useState(item.durationSeconds);
  const [editOpen, setEditOpen] = useState(false);
  const [editLoaded, setEditLoaded] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [lyricsAutoGenerated, setLyricsAutoGenerated] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"" | "preview" | "start" | "approve" | "reject" | "request_changes" | "save" | "delete" | "lyrics">("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lyricsRef = useRef<HTMLTextAreaElement | null>(null);
  const translationRef = useRef<HTMLTextAreaElement | null>(null);
  const noteReady = note.trim().length >= 10;
  const assignedElsewhere = currentStatus === "IN_REVIEW" && !isAssignedToMe;
  const canEdit = editableStatuses.includes(currentStatus) && (!assignedElsewhere || canManageCatalog);
  const canDecide = currentStatus === "IN_REVIEW" && isAssignedToMe;
  const canDelete = canManageCatalog && !item.publishedTrack && currentStatus !== "APPROVED";
  const canPreview = currentStatus !== "REJECTED";
  const badge = statusBadges[currentStatus];

  async function getPreview() {
    setPending("preview");
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/preview`, { cache: "no-store" });
      const outcome: { audioUrl?: string; artworkUrl?: string; durationSeconds?: number; error?: string } = await response.json();
      if (!response.ok || !outcome.audioUrl) throw new Error(outcome.error ?? "Could not prepare the private preview.");
      setAudioUrl(outcome.audioUrl);
      setArtworkUrl(outcome.artworkUrl ?? "");
      if (outcome.durationSeconds) setDurationSeconds(outcome.durationSeconds);
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : "Could not prepare the private preview.");
    } finally {
      setPending("");
    }
  }

  async function decide(action: "start" | "approve" | "reject" | "request_changes") {
    if (action === "approve" && !await confirmAction({ title: `Publish “${draft.title}”?`, description: "The recording, its metadata, and any lyrics are added to the public catalog straight away, and the submitter is notified.", confirmLabel: "Approve and publish" })) return;
    if (action === "reject" && !await confirmAction({ title: `Reject “${draft.title}”?`, description: "The submitter receives your review note, and the audio and cover art are permanently deleted from storage. This can’t be undone.", confirmLabel: "Reject and delete files", tone: "danger" })) return;
    setPending(action);
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(action === "approve" && note.trim() ? { reviewNote: note } : {}), ...(["reject", "request_changes"].includes(action) ? { reviewNote: note } : {}) }),
      });
      const outcome: { error?: string; status?: string; trackSlug?: string; storageCleanupFailures?: number } = await response.json();
      if (!response.ok) throw new Error(outcome.error ?? "Could not record this decision.");
      if (action === "start") {
        setCurrentStatus("IN_REVIEW");
        setIsAssignedToMe(true);
        onClaimed();
        showToast("Review assigned to you", "success", { description: "Listen to the private audio before deciding." });
        if (!audioUrl) void getPreview();
      } else {
        const labels = { approve: "Approved and published", reject: "Submission rejected", request_changes: "Changes requested" } as const;
        const description = action === "reject"
          ? outcome.storageCleanupFailures ? "The submitter was notified. Some files could not be deleted yet and will be retried." : "The submitter was notified and the audio and cover art were deleted from storage."
          : `“${draft.title}” · the submitter has been notified.`;
        showToast(labels[action], action === "approve" ? "success" : "info", { description });
        await onChanged();
      }
    } catch (decisionError) {
      const message = decisionError instanceof Error ? decisionError.message : "Could not record this decision.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending("");
    }
  }

  async function remove() {
    if (!await confirmAction({
      title: `Delete “${draft.title}” permanently?`,
      description: "The submission record, its notifications, and its audio and cover art in storage are deleted. The uploader keeps no copy in their submissions list. This can’t be undone.",
      confirmLabel: "Delete permanently",
      tone: "danger",
    })) return;
    setPending("delete");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/review`, { method: "DELETE" });
      const outcome: { error?: string; cleanupFailures?: number } = await response.json();
      if (!response.ok) throw new Error(outcome.error ?? "Could not delete this submission.");
      showToast("Submission deleted", "success", { description: outcome.cleanupFailures ? "Some files could not be removed from storage yet and will be retried." : "Its audio and cover art were removed from storage." });
      await onChanged();
    } catch (deleteError) {
      showToast(deleteError instanceof Error ? deleteError.message : "Could not delete this submission.", "error");
    } finally {
      setPending("");
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("save");
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const outcome: { changed?: boolean; error?: string } = await response.json();
      if (!response.ok) throw new Error(outcome.error ?? "Could not save the changes.");
      showToast(outcome.changed ? "Changes saved" : "No changes to save", outcome.changed ? "success" : "info", outcome.changed ? { description: "Cleared fields were removed. Approving uses these details." } : undefined);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Could not save the changes.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending("");
    }
  }

  async function loadEditable() {
    setEditLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${item._id}/review`, { cache: "no-store" });
      const outcome: Partial<Draft> & { artworkUrl?: string | null; hasArtwork?: boolean; durationSeconds?: number | null; lyricsAutoGeneratedAt?: string | null; error?: string } = await response.json();
      if (!response.ok) throw new Error(outcome.error ?? "Could not load the editable details.");
      const { artworkUrl: loadedArtwork, hasArtwork: loadedHasArtwork, durationSeconds: loadedDuration, lyricsAutoGeneratedAt, ...fields } = outcome;
      setLyricsAutoGenerated(Boolean(lyricsAutoGeneratedAt));
      delete (fields as { error?: string }).error;
      setDraft((current) => ({ ...current, ...fields }));
      if (loadedArtwork) setArtworkUrl(loadedArtwork);
      if (loadedHasArtwork !== undefined) setHasArtwork(loadedHasArtwork);
      if (loadedDuration) setDurationSeconds(loadedDuration);
      setEditLoaded(true);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the editable details.");
    } finally {
      setEditLoading(false);
    }
  }

  async function generateLyrics() {
    if (!await confirmAction({
      title: "Generate synced lyrics from the recording?",
      description: "The audio is transcribed with word timings. The result replaces the lyrics field below so you can correct it before saving.",
      confirmLabel: "Generate lyrics",
    })) return;
    setPending("lyrics");
    try {
      const response = await fetch(`/api/admin/lyrics/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: "submissions", id: item._id, language: draft.language }),
      });
      const outcome: { lyrics?: string; lineCount?: number; error?: string } = await response.json();
      if (!response.ok || !outcome.lyrics) throw new Error(outcome.error ?? "Lyrics could not be generated.");
      setDraft((current) => ({ ...current, lyrics: outcome.lyrics ?? current.lyrics }));
      showToast("Synced lyrics generated", "success", { description: `${outcome.lineCount ?? 0} timed lines · review the words, then save.` });
    } catch (lyricsError) {
      showToast(lyricsError instanceof Error ? lyricsError.message : "Lyrics could not be generated.", "error");
    } finally {
      setPending("");
    }
  }

  function toggleEdit(value: string) {
    const open = value === "edit";
    setEditOpen(open);
    if (open && !editLoaded && !editLoading) void loadEditable();
  }

  function onMediaChanged(change: MediaChange) {
    if (change.kind === "artwork") {
      setArtworkUrl(change.previewUrl ?? "");
      setHasArtwork(!change.removed);
    } else {
      if (change.previewUrl) setAudioUrl(change.previewUrl);
      if (change.durationSeconds) setDurationSeconds(change.durationSeconds);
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

  const field = <K extends Exclude<keyof Draft, "offlinePermissionDeclaration" | "downloadPermissionDeclaration" | "recordingType" | "moods">>(key: K) => (event: { currentTarget: { value: string } }) => {
    const value = event.currentTarget.value;
    setDraft((current) => ({ ...current, [key]: value }));
  };
  const idFor = (name: string) => `submission-${name}-${item._id}`;

  return (
    <article className="ui-card admin-review-card" data-status={currentStatus}>
      <header className="admin-review-head">
        <span className="admin-review-art" aria-hidden="true">
          {artworkUrl ? <Image src={artworkUrl} alt="" width={64} height={64} unoptimized /> : <FileAudio size={24} />}
        </span>
        <div className="admin-review-title">
          <h2 dir="auto">{draft.title}</h2>
          <p>{draft.artistName} · {draft.language}{draft.albumTitle ? ` · ${draft.albumTitle}` : ""}</p>
          <span className="ui-badge">{draft.recordingType === "NAAT" ? t.search.naat : t.search.nasheed}</span>
        </div>
        <span className="ui-badge ui-badge-dot" data-tone={badge.tone}>{badge.label}</span>
      </header>

      <dl className="admin-meta-grid">
        <div><dt>Submitted by</dt><dd><UserRound size={13} aria-hidden="true" /> {item.uploader?.name ?? "Deleted account"}{item.uploader?.email ? <small>{item.uploader.email}</small> : null}</dd></div>
        {item.createdAt ? <div><dt>Submitted</dt><dd><time dateTime={item.createdAt}>{dateFormatter.format(new Date(item.createdAt))}</time></dd></div> : null}
        <div><dt>Duration</dt><dd>{formatDuration(durationSeconds)}<small>Server-checked</small></dd></div>
        <div><dt>Offline listening</dt><dd><span className="ui-badge" data-tone={draft.offlinePermissionDeclaration ? "success" : undefined}>{draft.offlinePermissionDeclaration ? "Permitted" : "Not permitted"}</span></dd></div>
        <div><dt>File downloads</dt><dd><span className="ui-badge" data-tone={draft.downloadPermissionDeclaration ? "success" : undefined}>{draft.downloadPermissionDeclaration ? "Permitted" : "Not permitted"}</span></dd></div>
        {currentStatus === "IN_REVIEW" ? <div><dt>Reviewer</dt><dd>{isAssignedToMe ? "You" : item.reviewer?.name ?? "Another reviewer"}</dd></div> : null}
        {item.reviewedAt && ["APPROVED", "REJECTED", "CHANGES_REQUESTED"].includes(currentStatus) ? <div><dt>Decided</dt><dd><time dateTime={item.reviewedAt}>{dateFormatter.format(new Date(item.reviewedAt))}</time>{item.reviewer?.name ? <small>by {item.reviewer.name}</small> : null}</dd></div> : null}
      </dl>

      {draft.recordingType === "NAAT" ? <div className="ui-alert naat-policy-note" data-tone="warning" role="note"><Info size={16} aria-hidden="true" /><div><strong>{t.explore.naatGuideline}</strong><p>{t.explore.naatPolicy} {t.explore.naatPolicyReview}</p></div></div> : null}

      {draft.description || draft.credits ? (
        <div className="admin-review-notes">
          {draft.description ? <p dir="auto">{draft.description}</p> : null}
          {draft.credits ? <p dir="auto"><strong>Credits</strong> {draft.credits}</p> : null}
        </div>
      ) : null}

      {item.reviewNote && currentStatus !== "PENDING" && currentStatus !== "IN_REVIEW" ? (
        <div className="ui-alert" data-tone={currentStatus === "REJECTED" ? "danger" : currentStatus === "APPROVED" ? "success" : "warning"}>
          <MessageSquareWarning size={17} aria-hidden="true" />
          <div><strong>Review note sent to the submitter</strong><p dir="auto">{item.reviewNote}</p></div>
        </div>
      ) : null}

      {currentStatus === "REJECTED" ? (
        <div className="ui-alert" role="status"><Trash2 size={17} aria-hidden="true" /><div><strong>Files deleted from storage</strong><p>The audio and cover art for rejected submissions are removed from R2 when the decision is recorded.</p></div></div>
      ) : null}

      {currentStatus === "APPROVED" && !item.publishedTrack ? <div className="ui-alert" data-tone="warning">Approved previously; the catalog recording has since been deleted. This submission is retained as review history.</div> : null}
      {currentStatus === "APPROVED" && item.publishedTrack ? (
        <div className="admin-review-published">
          <span><CheckCircle2 size={16} aria-hidden="true" /> Published as <strong>{item.publishedTrack.title || draft.title}</strong> · {item.publishedTrack.status.toLowerCase()}</span>
          <div>
            {item.publishedTrack.status === "PUBLISHED" ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={`/tracks/${item.publishedTrack.slug}`}><ExternalLink size={14} aria-hidden="true" /> Open recording</Link> : null}
            {canManageCatalog ? <Link className="ui-btn ui-btn-sm" href={`/admin/catalog?entity=tracks&q=${encodeURIComponent(item.publishedTrack.title || draft.title)}`}><PencilLine size={14} aria-hidden="true" /> Edit everything in the catalog</Link> : null}
          </div>
        </div>
      ) : null}

      {canPreview ? (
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
      ) : null}

      {canEdit ? (
        <Accordion.Root type="single" collapsible value={editOpen ? "edit" : ""} onValueChange={toggleEdit} className="ui-accordion">
          <Accordion.Item value="edit" className="ui-accordion-item">
            <Accordion.Header className="ui-accordion-header">
              <Accordion.Trigger className="ui-accordion-trigger">
                <span className="ui-accordion-icon"><PencilLine size={18} aria-hidden="true" /></span>
                <span className="ui-accordion-copy"><strong>Edit every detail</strong><small>Type, title, artist, album, language, sound and mood, text, lyrics, translation, offline permission, cover art and audio. Clear a field to remove it.</small></span>
                <ChevronDown className="ui-accordion-chevron" size={18} aria-hidden="true" />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content className="ui-accordion-content">
              <div className="ui-accordion-body">
                {editLoading ? <p className="admin-inline-loading" aria-live="polite"><LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> Loading every editable detail…</p> : null}
                {editLoaded ? (
                  <>
                    <MediaManager subject="submissions" id={item._id} title={draft.title} artworkUrl={artworkUrl || null} hasArtwork={hasArtwork} onChanged={onMediaChanged} disabled={pending !== ""} />
                    <form className="admin-form-grid" onSubmit={(event) => void save(event)}>
                      <div className="ui-field"><span className="ui-label" id={idFor("recording-type-label")}>{t.search.recordingType}</span><RecordingTypeSelect labelledBy={idFor("recording-type-label")} value={draft.recordingType} onChange={(recordingType) => setDraft((current) => ({ ...current, recordingType }))} /></div>
                      <div className="ui-field"><label className="ui-label" htmlFor={idFor("title")}><span>Recording title</span></label><input className="ui-input" id={idFor("title")} dir="auto" value={draft.title} maxLength={180} required onChange={field("title")} /></div>
                      <div className="ui-field"><label className="ui-label" htmlFor={idFor("artist")}><span>Artist</span></label><input className="ui-input" id={idFor("artist")} dir="auto" value={draft.artistName} maxLength={120} required onChange={field("artistName")} /></div>
                      <div className="ui-field"><label className="ui-label" htmlFor={idFor("album")}><span>Album</span> <small>Optional</small></label><input className="ui-input" id={idFor("album")} dir="auto" value={draft.albumTitle} maxLength={180} onChange={field("albumTitle")} /></div>
                      <div className="ui-field"><label className="ui-label" id={idFor("language-label")}><span>Language</span></label><SelectField aria-labelledby={idFor("language-label")} value={draft.language} onValueChange={(value) => setDraft((current) => ({ ...current, language: value }))} options={catalogLanguages} /></div>
                      <div className="ui-field"><label className="ui-label" htmlFor={idFor("transliteration")}><span>Transliteration</span> <small>Optional</small></label><input className="ui-input" id={idFor("transliteration")} value={draft.transliteration} maxLength={300} onChange={field("transliteration")} /></div>
                      <div className="ui-field"><label className="ui-label" id={idFor("translation-language-label")}><span>Translation language</span></label><SelectField aria-labelledby={idFor("translation-language-label")} value={draft.translationLanguage} onValueChange={(value) => setDraft((current) => ({ ...current, translationLanguage: value }))} options={translationLanguages} /></div>
                      <div className="ui-field"><label className="ui-label" id={idFor("instrumentation-label")}><span>Performance</span> <small>Optional</small></label><InstrumentationSelect labelledBy={idFor("instrumentation-label")} value={draft.instrumentation} onChange={(value) => setDraft((current) => ({ ...current, instrumentation: value }))} /></div>
                      <div className="ui-field"><span className="ui-label" id={idFor("moods-label")}><span>Mood &amp; occasion</span> <small>Up to 4</small></span><MoodPicker labelledBy={idFor("moods-label")} value={draft.moods} onChange={(moods) => setDraft((current) => ({ ...current, moods }))} /></div>
                      <div className="ui-field admin-form-wide"><label className="ui-label" htmlFor={idFor("description")}><span>Description</span> <small>{draft.description.length.toLocaleString("en")} / 4,000</small></label><textarea className="ui-textarea" id={idFor("description")} dir="auto" rows={5} maxLength={4_000} value={draft.description} onChange={field("description")} /></div>
                      <div className="ui-field admin-form-wide"><label className="ui-label" htmlFor={idFor("credits")}><span>Credits</span></label><textarea className="ui-textarea" id={idFor("credits")} dir="auto" rows={5} maxLength={2_000} value={draft.credits} onChange={field("credits")} /></div>
                      <div className="ui-field admin-form-wide">
                        <div className="admin-field-head">
                          <label className="ui-label" htmlFor={idFor("lyrics")}><span>Lyrics</span></label>
                          <div className="admin-field-tools">
                            <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={pending !== ""} onClick={() => void generateLyrics()}>{pending === "lyrics" ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <FileAudio size={14} aria-hidden="true" />} Auto-generate</button>
                            <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={!audioUrl || pending !== ""} onClick={() => insertTimestamp("lyrics")}><Stamp size={14} aria-hidden="true" /> Stamp time</button>
                            {draft.lyrics ? <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={() => setDraft((current) => ({ ...current, lyrics: "" }))}><X size={14} aria-hidden="true" /> Clear</button> : null}
                          </div>
                        </div>
                        <textarea className="ui-textarea admin-lyrics-editor" ref={lyricsRef} id={idFor("lyrics")} dir="ltr" rows={8} maxLength={20_000} value={draft.lyrics} onChange={field("lyrics")} />
                        {lyricsAutoGenerated ? <p className="ui-hint admin-auto-lyrics"><FileAudio size={13} aria-hidden="true" /> These lyrics were drafted automatically from the recording. Check every word before approving.</p> : null}
                        <p className="ui-hint">Auto-generate transcribes the recording with timings, or select a line, play the preview, and stamp its position.</p>
                      </div>
                      <div className="ui-field admin-form-wide">
                        <div className="admin-field-head">
                          <label className="ui-label" htmlFor={idFor("translation")}><span>Translation</span></label>
                          <div className="admin-field-tools">
                            <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={!audioUrl || pending !== ""} onClick={() => insertTimestamp("translation")}><Stamp size={14} aria-hidden="true" /> Stamp time</button>
                            {draft.translation ? <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={() => setDraft((current) => ({ ...current, translation: "" }))}><X size={14} aria-hidden="true" /> Clear</button> : null}
                          </div>
                        </div>
                        <textarea className="ui-textarea admin-lyrics-editor" ref={translationRef} id={idFor("translation")} dir="ltr" rows={7} maxLength={20_000} value={draft.translation} onChange={field("translation")} />
                        <p className="ui-hint">Unstamped lines receive automatic timing when published; existing timestamps stay editable.</p>
                      </div>
                      <label className="ui-checkbox admin-form-wide">
                        <Checkbox  checked={draft.offlinePermissionDeclaration} onCheckedChange={(checked) => { setDraft((current) => ({ ...current, offlinePermissionDeclaration: checked })); }} />
                        <span><strong>Allow offline listening</strong><br />Only enable when the rights holder has granted offline permission. The submitter originally {item.offlinePermissionDeclaration ? "granted" : "did not grant"} it.</span>
                      </label>
                      <label className="ui-checkbox admin-form-wide">
                        <Checkbox  checked={draft.downloadPermissionDeclaration} onCheckedChange={(checked) => { setDraft((current) => ({ ...current, downloadPermissionDeclaration: checked })); }} />
                        <span><strong>Allow file downloads</strong><br />Signed-in listeners can save the audio file to their device. The submitter originally {item.downloadPermissionDeclaration ? "allowed" : "did not allow"} it.</span>
                      </label>
                      {error ? <div className="ui-alert admin-form-wide" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Could not save</strong><p>{error}</p></div></div> : null}
                      <div className="admin-form-footer admin-form-wide">
                        <p className="ui-hint">The rights declaration stays the submitter’s. Every edit is recorded in the audit log.</p>
                        <button className="ui-btn" type="submit" disabled={pending !== ""}>{pending === "save" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />} Save changes</button>
                      </div>
                    </form>
                  </>
                ) : null}
              </div>
            </Accordion.Content>
          </Accordion.Item>
        </Accordion.Root>
      ) : null}

      {canDecide ? (
        <div className="admin-review-decision">
          <div className="ui-field">
            <label className="ui-label" htmlFor={idFor("note")}><span>Review note</span> <small>{note.length.toLocaleString("en")} / 4,000 · required to reject or request changes</small></label>
            <textarea className="ui-textarea" id={idFor("note")} rows={5} maxLength={4_000} value={note} placeholder="Explain your decision. The submitter sees this note." onChange={(event) => setNote(event.currentTarget.value)} />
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
      {assignedElsewhere ? <div className="ui-alert" role="status"><Info size={17} aria-hidden="true" /><div><strong>Assigned to {item.reviewer?.name ?? "another reviewer"}</strong><p>Only the assigned reviewer can record a decision{canManageCatalog ? ", but as an administrator you can still edit its details." : "."}</p></div></div> : null}
      {error && !editOpen ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Something went wrong</strong><p>{error}</p></div></div> : null}
      {canDelete ? (
        <footer className="admin-review-footer">
          <span className="ui-hint">Deleting removes the record and any remaining files from storage.</span>
          <button className="ui-btn ui-btn-danger-soft ui-btn-sm" type="button" disabled={pending !== ""} onClick={() => void remove()}>
            {pending === "delete" ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <Trash2 size={14} aria-hidden="true" />} Delete permanently
          </button>
        </footer>
      ) : null}
    </article>
  );
}

function formatDuration(duration?: number) {
  if (!duration) return "Not available";
  return `${Math.floor(duration / 60)}:${String(Math.round(duration) % 60).padStart(2, "0")}`;
}
