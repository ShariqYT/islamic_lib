"use client";

import { useState } from "react";

type ReviewStatus = "PENDING" | "VERIFIED" | "SUSPENDED";
type CreatorEntry = { id: string; displayName: string; biography: string; websiteUrl: string; socialLinks: string[]; status: ReviewStatus; createdAt: string | Date; user: { id: string; name: string; email: string; role: string; status: string } | null };
type CreatorPage = { items: CreatorEntry[]; page: number; limit: number; total: number; pages: number };

export function CreatorProfileManager({ initialPage, initialStatus }: { initialPage: CreatorPage; initialStatus: ReviewStatus }) {
  const [result, setResult] = useState(initialPage);
  const [status, setStatus] = useState(initialStatus);
  const [pendingId, setPendingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load(nextStatus = status) {
    const response = await fetch(`/api/admin/creators?status=${nextStatus}&page=1&limit=25`, { cache: "no-store" });
    const data = await response.json() as CreatorPage & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "Could not refresh creator profiles.");
    setResult(data);
  }

  async function review(profile: CreatorEntry, nextStatus: "VERIFIED" | "SUSPENDED") {
    setPendingId(profile.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/creators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: profile.id, status: nextStatus }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update creator profile.");
      setMessage(`${profile.displayName} marked ${nextStatus.toLowerCase()}.`);
      await load();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Could not update creator profile.");
    } finally {
      setPendingId("");
    }
  }

  async function changeStatus(nextStatus: ReviewStatus) {
    setStatus(nextStatus);
    setError("");
    try { await load(nextStatus); } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Could not load creator profiles."); }
  }

  return (
    <section className="creator-review-manager">
      <label className="creator-status-filter">Profile status<select value={status} onChange={(event) => void changeStatus(event.currentTarget.value as ReviewStatus)}><option value="PENDING">Pending</option><option value="VERIFIED">Verified</option><option value="SUSPENDED">Suspended</option></select></label>
      <p className="search-result-heading"><strong>{result.total} {result.total === 1 ? "profile" : "profiles"}</strong><span>Creator profiles</span></p>
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {result.items.length ? <div className="review-card-list">{result.items.map((profile) => <article className="review-card" key={profile.id}>
        <div className="review-card-top"><div><p className="eyebrow">{profile.user?.name ?? "Deleted account"} · {profile.user?.email ?? "no account email"}</p><h2>{profile.displayName}</h2></div><span className={`status-pill status-${profile.status.toLowerCase()}`}>{profile.status}</span></div>
        {profile.user && <p className="review-uploader">Account role {profile.user.role} · {profile.user.status}</p>}
        {profile.biography && <p className="review-description">{profile.biography}</p>}
        {profile.websiteUrl && <p><a href={profile.websiteUrl} target="_blank" rel="noreferrer">Website ↗</a></p>}
        {profile.socialLinks.map((url) => <p key={url}><a href={url} target="_blank" rel="noreferrer">{url} ↗</a></p>)}
        {profile.status === "PENDING" && <div className="review-actions"><button type="button" className="button button-dark" disabled={pendingId === profile.id || profile.user?.status !== "ACTIVE"} onClick={() => void review(profile, "VERIFIED")}>{pendingId === profile.id ? "Saving…" : "Verify profile"}</button><button type="button" className="button button-outline" disabled={pendingId === profile.id} onClick={() => void review(profile, "SUSPENDED")}>Suspend profile</button></div>}
        {profile.status === "VERIFIED" && <div className="review-actions"><button type="button" className="button button-outline" disabled={pendingId === profile.id} onClick={() => void review(profile, "SUSPENDED")}>Suspend profile</button></div>}
        {profile.status === "SUSPENDED" && <div className="review-actions"><button type="button" className="button button-outline" disabled={pendingId === profile.id || profile.user?.status !== "ACTIVE"} onClick={() => void review(profile, "VERIFIED")}>Restore verification</button></div>}
      </article>)}</div> : <div className="catalog-empty"><span className="empty-label">QUEUE CLEAR</span><h2>No {status.toLowerCase()} creator profiles.</h2><p>New creator profiles will appear after an authorized creator saves their details.</p></div>}
    </section>
  );
}
