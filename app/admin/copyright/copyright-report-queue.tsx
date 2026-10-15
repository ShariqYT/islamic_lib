"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Ban, CheckCircle2, CircleAlert, Clock3, Download, FileWarning, Inbox, Info, Layers, LoaderCircle, Mail, MailCheck, PlayCircle, RefreshCw,
  RotateCcw, ShieldX, XCircle,
} from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";

type ReportStatus = "OPEN" | "IN_REVIEW" | "TAKEDOWN" | "REJECTED" | "RESOLVED";
type QueueFilter = "OPEN" | "IN_REVIEW" | "ALL";
type ReportItem = {
  _id: string;
  claimantName: string;
  claimantEmail: string;
  workDescription: string;
  claimOfAuthority: boolean;
  hasEvidence: boolean;
  evidencePending: boolean;
  status: ReportStatus;
  resolutionNote?: string;
  createdAt: string;
  track?: { _id: string; title: string; slug: string; status: string } | null;
  reviewer?: { _id: string; name: string } | null;
};

const PAGE_SIZE = 25;
const statusLabels: Record<ReportStatus, string> = { OPEN: "New", IN_REVIEW: "In review", TAKEDOWN: "Taken down", REJECTED: "Rejected", RESOLVED: "Resolved" };
const statusTones: Record<ReportStatus, string> = { OPEN: "warning", IN_REVIEW: "info", TAKEDOWN: "danger", REJECTED: "neutral", RESOLVED: "success" };
const trackStatusLabels: Record<string, string> = { PUBLISHED: "Published", DRAFT: "Draft", HIDDEN: "Hidden", TAKEN_DOWN: "Taken down" };
const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function fetchReports(status: QueueFilter, page: number, limit: number, signal?: AbortSignal) {
  const response = await fetch(`/api/admin/copyright-reports?status=${status}&page=${page}&limit=${limit}`, { cache: "no-store", signal });
  const result: { items?: ReportItem[]; total?: number; error?: string } = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Could not load copyright reports.");
  return { items: result.items ?? [], total: result.total ?? 0 };
}

async function fetchCounts(signal?: AbortSignal) {
  const [open, inReview, all] = await Promise.all((["OPEN", "IN_REVIEW", "ALL"] as const).map((status) => fetchReports(status, 1, 1, signal)));
  return { OPEN: open.total, IN_REVIEW: inReview.total, ALL: all.total };
}

export function CopyrightReportQueue({ reviewerId, initialCounts }: { reviewerId: string; initialCounts: Record<QueueFilter, number> }) {
  const [status, setStatus] = useState<QueueFilter>("OPEN");
  const [items, setItems] = useState<ReportItem[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState(initialCounts);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emailPending, setEmailPending] = useState<"" | "send" | "retry">("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [list, nextCounts] = await Promise.all([fetchReports(status, page, PAGE_SIZE), fetchCounts()]);
      setItems(list.items);
      setTotal(list.total);
      setCounts(nextCounts);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load copyright reports.");
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    const controller = new AbortController();
    fetchReports(status, page, PAGE_SIZE, controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        setItems(list.items);
        setTotal(list.total);
      })
      .catch((loadError: unknown) => { if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : "Could not load copyright reports."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, status]);

  function changeStatus(nextStatus: QueueFilter) {
    if (nextStatus === status) return;
    setLoading(true);
    setError("");
    setPage(1);
    setStatus(nextStatus);
  }

  function changePage(nextPage: number) {
    setLoading(true);
    setPage(nextPage);
  }

  async function processClaimantEmails(retryFailed: boolean) {
    setEmailPending(retryFailed ? "retry" : "send");
    try {
      const response = await fetch("/api/admin/copyright-reports/process-outbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retryFailed }),
      });
      const result: { sent?: number; failed?: number; remaining?: number; requeued?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not process claimant emails.");
      showToast(retryFailed ? "Failed emails retried" : "Claimant emails processed", result.failed ? "warning" : "success", {
        description: `${result.sent ?? 0} sent · ${result.failed ?? 0} failed · ${result.remaining ?? 0} pending${retryFailed ? ` · ${result.requeued ?? 0} retried` : ""}`,
      });
    } catch (processError) {
      showToast(processError instanceof Error ? processError.message : "Could not process claimant emails.", "error");
    } finally {
      setEmailPending("");
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="admin-section" aria-label="Copyright report review queue">
      <div className="admin-queue-toolbar">
        <div className="ui-tabs-list" role="group" aria-label="Filter copyright reports">
          <button className="ui-tab" type="button" aria-pressed={status === "OPEN"} onClick={() => changeStatus("OPEN")}><Inbox size={15} aria-hidden="true" /> New <span className="ui-tab-count">{counts.OPEN}</span></button>
          <button className="ui-tab" type="button" aria-pressed={status === "IN_REVIEW"} onClick={() => changeStatus("IN_REVIEW")}><Clock3 size={15} aria-hidden="true" /> In review <span className="ui-tab-count">{counts.IN_REVIEW}</span></button>
          <button className="ui-tab" type="button" aria-pressed={status === "ALL"} onClick={() => changeStatus("ALL")}><Layers size={15} aria-hidden="true" /> All reports <span className="ui-tab-count">{counts.ALL}</span></button>
        </div>
        <div className="admin-queue-toolbar-actions">
          <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" onClick={() => void processClaimantEmails(false)} disabled={emailPending !== ""}>
            {emailPending === "send" ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <MailCheck size={14} aria-hidden="true" />} Send claimant emails
          </button>
          <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={() => void processClaimantEmails(true)} disabled={emailPending !== ""}>
            {emailPending === "retry" ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />} Retry failed
          </button>
          <button className="ui-icon-btn" type="button" aria-label="Refresh reports" title="Refresh reports" onClick={() => { setLoading(true); void load(); }} disabled={loading}>
            <RefreshCw className={loading ? "ui-spinner" : undefined} size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Reports could not be loaded</strong><p>{error}</p></div></div> : null}
      {loading && !items.length ? (
        <div className="admin-card-skeletons" aria-live="polite" aria-label="Loading copyright reports">{Array.from({ length: 3 }, (_, index) => <span className="ui-skeleton" key={index} />)}</div>
      ) : items.length ? (
        <div className="admin-review-list" aria-busy={loading}>
          {items.map((item) => <CopyrightReportCard key={item._id} item={item} reviewerId={reviewerId} onUpdated={load} onStarted={() => { changeStatus("IN_REVIEW"); void fetchCounts().then(setCounts).catch(() => undefined); }} />)}
        </div>
      ) : (
        <div className="ui-empty">
          <span className="ui-empty-icon"><CheckCircle2 size={24} aria-hidden="true" /></span>
          <h3>{status === "OPEN" ? "No new reports" : status === "IN_REVIEW" ? "Nothing is in review" : "No reports yet"}</h3>
          <p>Reports submitted through the public rights form appear here for copyright reviewers only.</p>
        </div>
      )}
      {total > PAGE_SIZE ? (
        <nav className="ui-pagination" aria-label="Copyright report pages">
          <span>Page {page} of {pages} · {total} reports</span>
          <div className="ui-pagination-controls">
            <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={loading || page === 1} onClick={() => changePage(page - 1)}>Previous</button>
            <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={loading || page >= pages} onClick={() => changePage(page + 1)}>Next</button>
          </div>
        </nav>
      ) : null}
    </section>
  );
}

function CopyrightReportCard({ item, reviewerId, onUpdated, onStarted }: { item: ReportItem; reviewerId: string; onUpdated: () => Promise<void>; onStarted: () => void }) {
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<"" | "start" | "takedown" | "reject" | "resolve">("");
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const assignedToMe = item.reviewer?._id === reviewerId;
  const noteReady = note.trim().length >= 10;

  async function decide(action: "start" | "takedown" | "reject" | "resolve") {
    if (action === "takedown" && !await confirmAction({ title: `Take down “${item.track?.title ?? "this recording"}”?`, description: "The recording is removed from the public catalog immediately, and the claimant and uploader are notified with your resolution note.", confirmLabel: "Take down track", tone: "danger" })) return;
    if (action === "reject" && !await confirmAction({ title: "Reject this report?", description: "The recording stays available. The claimant receives your resolution note.", confirmLabel: "Reject report", tone: "warning" })) return;
    setPending(action);
    setError("");
    try {
      const response = await fetch(`/api/admin/copyright-reports/${item._id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(action === "start" ? {} : { resolutionNote: note }) }),
      });
      const result: { status?: ReportStatus; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the review decision.");
      if (action === "start") {
        showToast("Report assigned to you", "success", { description: `From ${item.claimantName}` });
        onStarted();
      } else {
        showToast(`Report ${result.status ? statusLabels[result.status].toLowerCase() : "updated"}`, action === "takedown" ? "warning" : "success", { description: "The claimant will be emailed your resolution note." });
        await onUpdated();
      }
    } catch (decisionError) {
      const message = decisionError instanceof Error ? decisionError.message : "Could not save the review decision.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending("");
    }
  }

  async function downloadEvidence() {
    setDownloading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/copyright-reports/${item._id}/evidence`, { method: "POST" });
      const result: { url?: string; error?: string } = await response.json();
      if (!response.ok || !result.url) throw new Error(result.error ?? "Could not open the evidence file.");
      window.location.assign(result.url);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "Could not open the evidence file.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <article className="ui-card admin-review-card" data-status={item.status}>
      <header className="admin-review-head">
        <span className="ui-avatar ui-avatar-lg admin-claimant-avatar" data-tone={avatarToneFor(item.claimantName)} aria-hidden="true">{initialsFor(item.claimantName)}</span>
        <div className="admin-review-title">
          <h2>{item.claimantName}</h2>
          <p><a className="admin-inline-link" href={`mailto:${item.claimantEmail}`}><Mail size={13} aria-hidden="true" /> {item.claimantEmail}</a></p>
        </div>
        <span className="ui-badge ui-badge-dot" data-tone={statusTones[item.status] === "neutral" ? undefined : statusTones[item.status]}>{statusLabels[item.status]}</span>
      </header>

      <dl className="admin-meta-grid">
        <div><dt>Received</dt><dd><time dateTime={item.createdAt}>{dateFormatter.format(new Date(item.createdAt))}</time></dd></div>
        <div><dt>Catalog recording</dt><dd>{item.track ? <>{item.track.status === "PUBLISHED" ? <Link className="admin-inline-link" href={`/tracks/${item.track.slug}`}>{item.track.title}</Link> : item.track.title}<span className="ui-badge" data-tone={item.track.status === "TAKEN_DOWN" ? "danger" : item.track.status === "PUBLISHED" ? "success" : undefined}>{trackStatusLabels[item.track.status] ?? item.track.status}</span></> : "Not linked"}</dd></div>
        <div><dt>Evidence</dt><dd>{item.hasEvidence ? <button className="ui-btn ui-btn-soft ui-btn-sm" type="button" disabled={downloading} onClick={() => void downloadEvidence()}>{downloading ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <Download size={14} aria-hidden="true" />} Download</button> : item.evidencePending ? <span className="ui-badge" data-tone="warning">Upload pending</span> : "None provided"}</dd></div>
        <div><dt>Reviewer</dt><dd>{item.reviewer ? (assignedToMe ? "You" : item.reviewer.name) : "Unassigned"}</dd></div>
      </dl>

      <blockquote className="admin-claim">
        <span><FileWarning size={14} aria-hidden="true" /> Claimed work</span>
        <p>{item.workDescription}</p>
        <small><CheckCircle2 size={13} aria-hidden="true" /> The claimant affirmed they are authorized to report this work.</small>
      </blockquote>

      {item.resolutionNote ? <div className="ui-alert" data-tone={item.status === "TAKEDOWN" ? "warning" : item.status === "RESOLVED" ? "success" : undefined}><Info size={17} aria-hidden="true" /><div><strong>Resolution note</strong><p>{item.resolutionNote}</p></div></div> : null}

      {item.status === "OPEN" ? (
        <div className="admin-decision-bar">
          <p className="ui-hint"><Info size={13} aria-hidden="true" /> The recording stays available until a reviewer records a takedown.</p>
          <div className="admin-decision-actions">
            <button className="ui-btn" type="button" disabled={pending !== ""} onClick={() => void decide("start")}>{pending === "start" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <PlayCircle size={15} aria-hidden="true" />} Start review</button>
          </div>
        </div>
      ) : null}
      {item.status === "IN_REVIEW" && !assignedToMe ? <div className="ui-alert" role="status"><Info size={17} aria-hidden="true" /><div><strong>Assigned to {item.reviewer?.name ?? "another reviewer"}</strong><p>Only the assigned reviewer can record a decision.</p></div></div> : null}
      {item.status === "IN_REVIEW" && assignedToMe ? (
        <div className="admin-review-decision">
          <div className="ui-field">
            <label className="ui-label" htmlFor={`copyright-note-${item._id}`}>Resolution note <small>{note.length.toLocaleString("en")} / 4,000 · required for every decision</small></label>
            <textarea className="ui-textarea" id={`copyright-note-${item._id}`} rows={3} maxLength={4_000} value={note} placeholder="Summarize the evidence and your decision. The claimant receives this note." onChange={(event) => setNote(event.currentTarget.value)} />
          </div>
          <div className="admin-decision-bar">
            <p className="ui-hint">{noteReady ? <><CheckCircle2 size={13} aria-hidden="true" /> Ready to record a decision.</> : <><Info size={13} aria-hidden="true" /> Write at least 10 characters to enable the decisions.</>}</p>
            <div className="admin-decision-actions">
              <button className="ui-btn ui-btn-secondary" type="button" disabled={pending !== "" || !noteReady} onClick={() => void decide("reject")}>{pending === "reject" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <XCircle size={15} aria-hidden="true" />} Reject report</button>
              <button className="ui-btn ui-btn-secondary" type="button" disabled={pending !== "" || !noteReady} onClick={() => void decide("resolve")}>{pending === "resolve" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />} Resolve</button>
              {item.track && item.track.status !== "TAKEN_DOWN" ? <button className="ui-btn ui-btn-danger" type="button" disabled={pending !== "" || !noteReady} onClick={() => void decide("takedown")}>{pending === "takedown" ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Ban size={15} aria-hidden="true" />} Take down track</button> : null}
            </div>
          </div>
        </div>
      ) : null}
      {item.status !== "OPEN" && item.status !== "IN_REVIEW" && !item.resolutionNote ? <p className="ui-hint"><ShieldX size={13} aria-hidden="true" /> This report is closed.</p> : null}
      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Something went wrong</strong><p>{error}</p></div></div> : null}
    </article>
  );
}
