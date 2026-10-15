"use client";

import { useState, type FormEvent } from "react";

type Item = { id: string; title: string; description: string; visibility: "PUBLIC" | "UNLISTED" | "PRIVATE"; moderationStatus: "ACTIVE" | "HIDDEN"; trackCount: number; updatedAt: string | Date; owner: { name: string; email: string; status: string } | null };
type Page = { items: Item[]; page: number; limit: number; total: number; pages: number };

export function AdminPlaylistManager({ initialPage, initialVisibility, initialQuery }: { initialPage: Page; initialVisibility: "ALL" | Item["visibility"]; initialQuery: string }) {
  const [result, setResult] = useState(initialPage);
  const [visibility, setVisibility] = useState(initialVisibility);
  const [query, setQuery] = useState(initialQuery);
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load(nextPage = 1, nextVisibility = visibility, nextQuery = query) {
    const params = new URLSearchParams({ page: String(nextPage), limit: "25", visibility: nextVisibility });
    if (nextQuery) params.set("q", nextQuery);
    const response = await fetch(`/api/admin/playlists?${params}`, { cache: "no-store" });
    const data = await response.json() as Page & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "Could not load playlists.");
    setResult(data);
  }

  async function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try { await load(1); } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Could not load playlists."); }
  }

  async function moderate(item: Item) {
    const nextStatus = item.moderationStatus === "HIDDEN" ? "ACTIVE" : "HIDDEN";
    if (nextStatus === "HIDDEN" && !window.confirm(`Hide “${item.title}” from public and unlisted views? The owner will not be able to share it again until moderation restores it.`)) return;
    setPendingId(item.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/playlists", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlistId: item.id, status: nextStatus }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update playlist moderation.");
      setMessage(`Playlist “${item.title}” is ${nextStatus.toLowerCase()}.`);
      await load(result.page);
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Could not update playlist moderation.");
    } finally { setPendingId(""); }
  }

  return (
    <section className="admin-playlist-manager">
      <form className="catalog-filter-form" onSubmit={filter}>
        <label>Search playlist or description<input maxLength={120} value={query} onChange={(event) => setQuery(event.currentTarget.value)} /></label>
        <label>Visibility<select value={visibility} onChange={(event) => setVisibility(event.currentTarget.value as typeof visibility)}><option value="ALL">All visibility</option><option value="PUBLIC">Public</option><option value="UNLISTED">Unlisted</option><option value="PRIVATE">Private</option></select></label>
        <button className="button button-dark" type="submit">Search playlists</button>
      </form>
      {error && <p className="form-message form-error" role="alert">{error}</p>}{message && <p className="form-message form-success" role="status">{message}</p>}
      <p className="search-result-heading"><strong>{result.total} {result.total === 1 ? "playlist" : "playlists"}</strong><span>All owners and visibility settings</span></p>
      {result.items.length ? <div className="review-card-list">{result.items.map((item) => <article className="review-card admin-playlist-card" key={item.id}>
        <div className="review-card-top"><div><p className="eyebrow">{item.owner?.name ?? "Deleted account"} · {item.owner?.email ?? "no account email"}</p><h2>{item.title}</h2></div><div className="admin-playlist-status"><span className={`status-pill status-${item.visibility.toLowerCase()}`}>{item.visibility}</span><span className={`status-pill status-${item.moderationStatus.toLowerCase()}`}>{item.moderationStatus}</span></div></div>
        <p className="review-uploader">{item.trackCount} tracks · owner account {item.owner?.status ?? "unavailable"} · updated {new Date(item.updatedAt).toLocaleString()}</p>
        {item.description && <p className="review-description">{item.description}</p>}
        <div className="review-actions">{item.visibility !== "PRIVATE" || item.moderationStatus === "HIDDEN" ? <button className="button button-outline" type="button" disabled={pendingId === item.id} onClick={() => void moderate(item)}>{pendingId === item.id ? "Saving…" : item.moderationStatus === "HIDDEN" ? "Restore sharing" : "Hide playlist"}</button> : <span className="review-uploader">Private playlist; no public moderation action is needed.</span>}</div>
      </article>)}</div> : <div className="catalog-empty"><span className="empty-label">NO MATCHES</span><h2>No playlists match these filters.</h2></div>}
      {result.pages > 1 && <nav className="history-pagination" aria-label="Playlist administration pages">{result.page > 1 ? <button className="button button-outline" type="button" onClick={() => void load(result.page - 1)}>← Newer</button> : <span />}<span>Page {result.page} of {result.pages}</span>{result.page < result.pages ? <button className="button button-outline" type="button" onClick={() => void load(result.page + 1)}>Older →</button> : <span />}</nav>}
    </section>
  );
}
