"use client";
import { Toggle } from "@/app/ui/toggle";


import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2, CircleAlert, Clock3, ExternalLink, Inbox, Info, LoaderCircle, Mail, PencilLine, PlayCircle, RefreshCw, RotateCcw, Undo2, XCircle,
} from "lucide-react";
import { PaginationButtons } from "@/app/ui/pagination-buttons";
import { SelectField } from "@/app/ui/select";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";
import { feedbackKindLabels, feedbackKinds, feedbackTargetHref, type FeedbackKind, type FeedbackStatus } from "@/lib/feedback/kinds";
import type { FeedbackItem } from "@/lib/feedback/service";

type FeedbackPage = { items: FeedbackItem[]; total: number; pages: number; page: number; counts: Record<FeedbackStatus, number> };

const PAGE_SIZE = 10;
const statusLabels: Record<FeedbackStatus, string> = { OPEN: "New", IN_REVIEW: "In review", RESOLVED: "Corrected", DISMISSED: "Dismissed" };
const statusTones: Record<FeedbackStatus, string | undefined> = { OPEN: "warning", IN_REVIEW: "info", RESOLVED: "success", DISMISSED: undefined };
const tabs: { status: FeedbackStatus; label: string; icon: typeof Inbox }[] = [
  { status: "OPEN", label: "New", icon: Inbox },
  { status: "IN_REVIEW", label: "In review", icon: Clock3 },
  { status: "RESOLVED", label: "Corrected", icon: CheckCircle2 },
  { status: "DISMISSED", label: "Dismissed", icon: XCircle },
];
const kindOptions = [{ value: "", label: "All categories" }, ...feedbackKinds.map((kind) => ({ value: kind, label: feedbackKindLabels[kind] }))];
const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" });

async function fetchFeedback(status: FeedbackStatus, kind: FeedbackKind | "", page: number, signal?: AbortSignal): Promise<FeedbackPage> {
  const params = new URLSearchParams({ status, page: String(page), limit: String(PAGE_SIZE), ...(kind ? { kind } : {}) });
  const response = await fetch(`/api/admin/feedback?${params}`, { cache: "no-store", signal });
  const result: FeedbackPage & { error?: string } = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Could not load feedback.");
  return result;
}

/** Tabbed, filterable review queue for listener reports and corrections. */
export function FeedbackQueue({ initial, canEditCatalog }: { initial: FeedbackPage; canEditCatalog: boolean }) {
  const [status, setStatus] = useState<FeedbackStatus>("OPEN");
  const [kind, setKind] = useState<FeedbackKind | "">("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<FeedbackPage>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const firstRun = useRef(true);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const next = await fetchFeedback(status, kind, page, signal);
      if (!signal?.aborted) setData(next);
    } catch (loadError) {
      if (!signal?.aborted) setError(loadError instanceof Error ? loadError.message : "Could not load feedback.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [kind, page, status]);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function changeStatus(next: FeedbackStatus) {
    if (next === status) return;
    setPage(1);
    setStatus(next);
  }

  return (
    <section className="admin-section" aria-label="Feedback review queue">
      <div className="admin-queue-toolbar">
        <div className="ui-tabs-list" role="group" aria-label="Filter by status">
          {tabs.map(({ status: value, label, icon: Icon }) => (
            <Toggle key={value} className="ui-tab" type="button" pressed={status === value} onClick={() => changeStatus(value)}>
              <Icon size={15} aria-hidden="true" /> {label} <span className="ui-tab-count">{data.counts[value]}</span>
            </Toggle>
          ))}
        </div>
        <div className="admin-queue-toolbar-actions">
          <SelectField size="sm" aria-label="Filter by category" value={kind} onValueChange={(value) => { setPage(1); setKind(value as FeedbackKind | ""); }} options={kindOptions} />
          <button className="ui-icon-btn" type="button" aria-label="Refresh feedback" title="Refresh feedback" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={loading ? "ui-spinner" : undefined} size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Feedback could not be loaded</strong><p>{error}</p></div></div> : null}
      {data.items.length ? (
        <div className="admin-review-list" aria-busy={loading}>
          {data.items.map((item) => <FeedbackCard key={item.id} item={item} canEditCatalog={canEditCatalog} onUpdated={() => load()} />)}
        </div>
      ) : (
        <div className="ui-empty">
          <span className="ui-empty-icon"><CheckCircle2 size={24} aria-hidden="true" /></span>
          <h3>{status === "OPEN" ? "No new reports" : status === "IN_REVIEW" ? "Nothing is in review" : status === "RESOLVED" ? "No corrections yet" : "Nothing dismissed"}</h3>
          <p>Reports sent from the Qur&apos;an reader, tafsir, recording pages and the public feedback page appear here.</p>
        </div>
      )}
      {data.total > PAGE_SIZE ? (
        <PaginationButtons page={page} pages={data.pages} label="Feedback" disabled={loading} total={data.total} noun={["report", "reports"]} onPageChange={setPage} />
      ) : null}
    </section>
  );
}

function FeedbackCard({ item, canEditCatalog, onUpdated }: { item: FeedbackItem; canEditCatalog: boolean; onUpdated: () => Promise<void> }) {
  const [note, setNote] = useState(item.adminNote ?? "");
  const [pending, setPending] = useState<FeedbackStatus | "">("");
  const reporterName = item.reporter?.name || item.reporter?.email || item.guestEmail || "Anonymous guest";
  const replyTo = item.reporter?.email || item.guestEmail;
  const href = feedbackTargetHref(item.target);
  const editHref = item.target.type === "track" && canEditCatalog ? `/admin/catalog?entity=tracks&q=${encodeURIComponent(item.target.label.split(" — ")[0] || item.target.ref)}` : null;

  async function update(next: FeedbackStatus) {
    if (next === "DISMISSED" && !await confirmAction({ title: "Dismiss this report?", description: "Use this when the text is already correct. A signed-in reporter is notified with your note.", confirmLabel: "Dismiss report", tone: "warning" })) return;
    setPending(next);
    try {
      const response = await fetch(`/api/admin/feedback/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, adminNote: note.trim() }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update the report.");
      showToast(next === "RESOLVED" ? "Marked as corrected" : next === "DISMISSED" ? "Report dismissed" : next === "IN_REVIEW" ? "Review started" : "Report reopened", "success", {
        description: (next === "RESOLVED" || next === "DISMISSED") && item.reporter ? "The reporter has been notified." : item.target.label,
      });
      await onUpdated();
    } catch (updateError) {
      showToast(updateError instanceof Error ? updateError.message : "Could not update the report.", "error");
    } finally {
      setPending("");
    }
  }

  const button = (next: FeedbackStatus, label: string, Icon: typeof Inbox, className = "ui-btn ui-btn-secondary") => (
    <button className={className} type="button" disabled={pending !== ""} onClick={() => void update(next)}>
      {pending === next ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Icon size={15} aria-hidden="true" />} {label}
    </button>
  );

  return (
    <article className="ui-card admin-review-card feedback-card" data-status={item.status}>
      <header className="admin-review-head">
        <span className="ui-avatar ui-avatar-lg" data-tone={avatarToneFor(reporterName)} aria-hidden="true">{initialsFor(reporterName)}</span>
        <div className="admin-review-title">
          <h2 dir="auto">{item.target.label}</h2>
          <p>
            <span className="ui-badge" data-tone="info">{item.kindLabel}</span>{" "}
            {reporterName}{item.reporter ? null : item.guestEmail ? " · guest" : null}
            {replyTo ? <> · <a className="admin-inline-link" href={`mailto:${replyTo}`}><Mail size={13} aria-hidden="true" /> Reply</a></> : null}
          </p>
        </div>
        <span className="ui-badge ui-badge-dot" data-tone={statusTones[item.status]}>{statusLabels[item.status]}</span>
      </header>

      <dl className="admin-meta-grid">
        <div><dt>Received</dt><dd><time dateTime={item.createdAt}>{dateFormatter.format(new Date(item.createdAt))} UTC</time></dd></div>
        <div><dt>Where</dt><dd><Link className="admin-inline-link" href={href} target="_blank">Open {item.target.type === "track" ? "recording" : item.target.type === "page" ? "page" : "verse"} <ExternalLink size={12} aria-hidden="true" /></Link></dd></div>
        <div><dt>Reviewer</dt><dd>{item.reviewer ?? "Unassigned"}</dd></div>
        {item.reviewedAt ? <div><dt>Closed</dt><dd><time dateTime={item.reviewedAt}>{dateFormatter.format(new Date(item.reviewedAt))} UTC</time></dd></div> : null}
      </dl>

      <blockquote className="admin-claim feedback-quote">
        <span><CircleAlert size={14} aria-hidden="true" /> What&apos;s wrong</span>
        <p dir="auto">{item.message}</p>
      </blockquote>
      {item.suggestion ? (
        <blockquote className="admin-claim feedback-quote feedback-suggestion">
          <span><PencilLine size={14} aria-hidden="true" /> Suggested correction</span>
          <p dir="auto">{item.suggestion}</p>
        </blockquote>
      ) : null}

      <div className="admin-review-decision">
        <div className="ui-field">
          <label className="ui-label" htmlFor={`feedback-note-${item.id}`}>Reviewer note <small>{note.length.toLocaleString("en")} / 2,000 · shared with a signed-in reporter</small></label>
          <textarea className="ui-textarea" id={`feedback-note-${item.id}`} rows={2} maxLength={2_000} value={note} placeholder="What did you verify and change? For example: checked against the Madinah mushaf; corrected the word in verse 2:255." onChange={(event) => setNote(event.currentTarget.value)} />
        </div>
        <div className="admin-decision-bar">
          <p className="ui-hint"><Info size={13} aria-hidden="true" /> {item.target.type === "track" ? "Fix lyrics, translation or credits in the catalog editor, then mark it corrected." : "Verify against an established mushaf, translation or tafsir before changing anything."}</p>
          <div className="admin-decision-actions">
            {editHref ? <Link className="ui-btn ui-btn-ghost" href={editHref}><PencilLine size={15} aria-hidden="true" /> Edit in catalog</Link> : null}
            {item.status === "OPEN" ? button("IN_REVIEW", "Start review", PlayCircle) : null}
            {item.status === "OPEN" || item.status === "IN_REVIEW" ? <>
              {button("DISMISSED", "Dismiss", XCircle)}
              {button("RESOLVED", "Mark corrected", CheckCircle2, "ui-btn")}
            </> : null}
            {item.status === "RESOLVED" || item.status === "DISMISSED" ? button("OPEN", "Reopen", item.status === "RESOLVED" ? RotateCcw : Undo2) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
