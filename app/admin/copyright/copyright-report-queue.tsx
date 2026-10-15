"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type ReportStatus = "OPEN" | "IN_REVIEW" | "TAKEDOWN" | "REJECTED" | "RESOLVED";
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

export function CopyrightReportQueue({ reviewerId }: { reviewerId: string }) {
  const [status, setStatus] = useState<"OPEN" | "IN_REVIEW" | "ALL">("OPEN");
  const [items, setItems] = useState<ReportItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emailPending, setEmailPending] = useState(false);
  const [emailMessage, setEmailMessage] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch(`/api/admin/copyright-reports?status=${status}&page=${page}&limit=50`, { cache: "no-store" });
      const result: { items?: ReportItem[]; total?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load copyright reports.");
      setItems(result.items ?? []);
      setTotal(result.total ?? 0);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load copyright reports.");
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    let cancelled = false;
    async function fetchQueue() {
      try {
        const response = await fetch(`/api/admin/copyright-reports?status=${status}&page=${page}&limit=50`, { cache: "no-store" });
        const result: { items?: ReportItem[]; total?: number; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load copyright reports.");
        if (!cancelled) {
          setItems(result.items ?? []);
          setTotal(result.total ?? 0);
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load copyright reports.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchQueue();
    return () => { cancelled = true; };
  }, [page, status]);

  function changeStatus(nextStatus: "OPEN" | "IN_REVIEW" | "ALL") {
    setLoading(true);
    setPage(1);
    setStatus(nextStatus);
  }

  async function processClaimantEmails(retryFailed: boolean) {
    setEmailPending(true);
    setError("");
    setEmailMessage("");
    try {
      const response = await fetch("/api/admin/copyright-reports/process-outbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retryFailed }),
      });
      const result: { sent?: number; failed?: number; remaining?: number; requeued?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not process claimant emails.");
      setEmailMessage(`${result.sent ?? 0} sent · ${result.failed ?? 0} failed · ${result.remaining ?? 0} pending${retryFailed ? ` · ${result.requeued ?? 0} retried` : ""}.`);
    } catch (processError) {
      setError(processError instanceof Error ? processError.message : "Could not process claimant emails.");
    } finally {
      setEmailPending(false);
    }
  }

  return (
    <section className="review-queue" aria-label="Copyright report review queue">
      <div className="review-tabs" role="group" aria-label="Filter copyright reports">
        <button type="button" aria-pressed={status === "OPEN"} onClick={() => changeStatus("OPEN")}>New reports</button>
        <button type="button" aria-pressed={status === "IN_REVIEW"} onClick={() => changeStatus("IN_REVIEW")}>In review</button>
        <button type="button" aria-pressed={status === "ALL"} onClick={() => changeStatus("ALL")}>All</button>
        <button className="review-refresh" type="button" onClick={() => { setLoading(true); void load(); }} disabled={loading}>Refresh</button>
        <button className="review-refresh" type="button" onClick={() => void processClaimantEmails(false)} disabled={emailPending}>{emailPending ? "Processing emails…" : "Process emails"}</button>
        <button className="review-refresh" type="button" onClick={() => void processClaimantEmails(true)} disabled={emailPending}>Retry failed emails</button>
      </div>
      {emailMessage && <p className="form-message form-success" role="status">{emailMessage}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {loading ? <p className="library-empty" aria-live="polite">Loading copyright reports…</p> : items.length ? (
        <div className="review-card-list">
          {items.map((item) => <CopyrightReportCard key={item._id} item={item} reviewerId={reviewerId} onUpdated={load} onStarted={() => changeStatus("IN_REVIEW")} />)}
        </div>
      ) : <div className="catalog-empty review-empty"><span className="empty-label">QUEUE CLEAR</span><h2>No reports here.</h2><p>New reports will appear after they are submitted.</p></div>}
      {!loading && total > 50 && <div className="library-pagination" aria-label="Copyright report pages">
        <button type="button" disabled={page === 1} onClick={() => { setLoading(true); setPage((current) => current - 1); }}>Previous</button>
        <span>Page {page} of {Math.ceil(total / 50)}</span>
        <button type="button" disabled={page >= Math.ceil(total / 50)} onClick={() => { setLoading(true); setPage((current) => current + 1); }}>Next</button>
      </div>}
    </section>
  );
}

function CopyrightReportCard({ item, reviewerId, onUpdated, onStarted }: { item: ReportItem; reviewerId: string; onUpdated: () => Promise<void>; onStarted: () => void }) {
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const assignedToMe = item.reviewer?._id === reviewerId;
  const active = item.status === "OPEN" || item.status === "IN_REVIEW";

  async function decide(action: "start" | "takedown" | "reject" | "resolve") {
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/copyright-reports/${item._id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(action === "start" ? {} : { resolutionNote: note }) }),
      });
      const result: { status?: ReportStatus; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the review decision.");
      if (action === "start") {
        onStarted();
      } else {
        setMessage(`Report marked ${result.status?.replaceAll("_", " ").toLowerCase() ?? "updated"}.`);
        await onUpdated();
      }
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : "Could not save the review decision.");
    } finally {
      setPending(false);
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
    <article className="review-card copyright-report-card-admin">
      <div className="review-card-top">
        <div><p className="eyebrow">Submitted {item.createdAt.slice(0, 10)}</p><h2>{item.claimantName}</h2><p className="review-uploader"><a href={`mailto:${encodeURIComponent(item.claimantEmail)}`}>{item.claimantEmail}</a></p></div>
        <span className={`status-pill status-${item.status.toLowerCase()}`}>{item.status.replaceAll("_", " ")}</span>
      </div>
      <p className="review-description">{item.workDescription}</p>
      <p className="review-uploader">Claimant affirmed authority to report.</p>
      {item.hasEvidence && <p className="review-uploader"><button className="button button-outline" type="button" disabled={downloading} onClick={() => void downloadEvidence()}>{downloading ? "Preparing evidence…" : "Download private evidence"}</button></p>}
      {item.evidencePending && <p className="review-uploader">The claimant’s evidence upload is waiting to be attached.</p>}
      {item.track && <p className="review-uploader">Catalog track: {item.track.status === "PUBLISHED" ? <Link href={`/tracks/${item.track.slug}`}>{item.track.title}</Link> : item.track.title} · {item.track.status.replaceAll("_", " ")}</p>}
      {item.resolutionNote && <p className="copyright-resolution-note"><strong>Resolution note:</strong> {item.resolutionNote}</p>}
      {active && item.status === "OPEN" && <div className="review-actions"><button className="button button-dark" type="button" disabled={pending} onClick={() => void decide("start")}>Start review</button></div>}
      {item.status === "IN_REVIEW" && !assignedToMe && <p className="review-uploader">Assigned to {item.reviewer?.name ?? "another reviewer"}.</p>}
      {item.status === "IN_REVIEW" && assignedToMe && <div className="review-decision">
        <label htmlFor={`copyright-note-${item._id}`}>Resolution note <span className="field-hint">required for each decision</span></label>
        <textarea id={`copyright-note-${item._id}`} rows={3} maxLength={4_000} value={note} onChange={(event) => setNote(event.currentTarget.value)} />
        <div className="review-actions">
          {item.track && item.track.status !== "TAKEN_DOWN" && <button className="button button-dark" type="button" disabled={pending || note.trim().length < 10} onClick={() => void decide("takedown")}>Take down track</button>}
          <button className="button button-outline" type="button" disabled={pending || note.trim().length < 10} onClick={() => void decide("resolve")}>Resolve</button>
          <button className="button button-outline" type="button" disabled={pending || note.trim().length < 10} onClick={() => void decide("reject")}>Reject report</button>
        </div>
      </div>}
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
    </article>
  );
}
