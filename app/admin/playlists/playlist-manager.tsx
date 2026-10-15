"use client";

import { useState, type FormEvent } from "react";
import { CircleAlert, EyeOff, Globe2, Link2, ListMusic, LoaderCircle, Lock, RotateCcw, Search, X } from "lucide-react";
import { SelectField } from "@/app/ui/select";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";

type Visibility = "PUBLIC" | "UNLISTED" | "PRIVATE";
type Item = { id: string; title: string; description: string; visibility: Visibility; moderationStatus: "ACTIVE" | "HIDDEN"; trackCount: number; updatedAt: string | Date; owner: { name: string; email: string; status: string } | null };
type Page = { items: Item[]; page: number; limit: number; total: number; pages: number };

const visibilityMeta: Record<Visibility, { label: string; icon: typeof Globe2; tone?: string }> = {
  PUBLIC: { label: "Public", icon: Globe2, tone: "primary" },
  UNLISTED: { label: "Unlisted", icon: Link2, tone: "info" },
  PRIVATE: { label: "Private", icon: Lock },
};
const updatedFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function AdminPlaylistManager({ initialPage, initialVisibility, initialQuery }: { initialPage: Page; initialVisibility: "ALL" | Visibility; initialQuery: string }) {
  const [result, setResult] = useState(initialPage);
  const [visibility, setVisibility] = useState(initialVisibility);
  const [query, setQuery] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");

  async function load(nextPage = 1, nextVisibility = visibility, nextQuery = appliedQuery) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(nextPage), limit: "25", visibility: nextVisibility });
    if (nextQuery) params.set("q", nextQuery);
    try {
      const response = await fetch(`/api/admin/playlists?${params}`, { cache: "no-store" });
      const data = await response.json() as Page & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not load playlists.");
      setResult(data);
      const url = new URLSearchParams();
      if (nextVisibility !== "ALL") url.set("visibility", nextVisibility);
      if (nextQuery) url.set("q", nextQuery);
      window.history.replaceState(null, "", url.size ? `/admin/playlists?${url}` : "/admin/playlists");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load playlists.");
    } finally {
      setLoading(false);
    }
  }

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextQuery = query.trim();
    setAppliedQuery(nextQuery);
    void load(1, visibility, nextQuery);
  }

  function changeVisibility(value: string) {
    const next = value as "ALL" | Visibility;
    setVisibility(next);
    void load(1, next, appliedQuery);
  }

  function clear() {
    setQuery("");
    setAppliedQuery("");
    setVisibility("ALL");
    void load(1, "ALL", "");
  }

  async function moderate(item: Item) {
    const nextStatus = item.moderationStatus === "HIDDEN" ? "ACTIVE" : "HIDDEN";
    const confirmed = await confirmAction(nextStatus === "HIDDEN"
      ? { title: `Hide “${item.title}”?`, description: "It disappears from public and unlisted views, and the owner can’t share it again until moderation restores it. The owner keeps private access.", confirmLabel: "Hide playlist", tone: "danger" }
      : { title: `Restore sharing for “${item.title}”?`, description: "The playlist returns to its owner’s chosen visibility.", confirmLabel: "Restore sharing" });
    if (!confirmed) return;
    setPendingId(item.id);
    try {
      const response = await fetch("/api/admin/playlists", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlistId: item.id, status: nextStatus }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update playlist moderation.");
      showToast(nextStatus === "HIDDEN" ? "Playlist hidden" : "Sharing restored", "success", { description: item.title });
      await load(result.page);
    } catch (reviewError) {
      showToast(reviewError instanceof Error ? reviewError.message : "Could not update playlist moderation.", "error");
    } finally {
      setPendingId("");
    }
  }

  const filtered = Boolean(appliedQuery || visibility !== "ALL");

  return (
    <section className="admin-section" aria-label="Playlist moderation">
      <form className="ui-card admin-filter-bar" onSubmit={filter} role="search">
        <label className="visually-hidden" htmlFor="admin-playlist-search">Search playlists</label>
        <span className="ui-input-icon admin-filter-search">
          <Search size={16} aria-hidden="true" />
          <input id="admin-playlist-search" className="ui-input" type="search" maxLength={120} value={query} placeholder="Search by playlist title or description" onChange={(event) => setQuery(event.currentTarget.value)} />
        </span>
        <SelectField aria-label="Visibility" value={visibility} onValueChange={changeVisibility} className="admin-filter-select" options={[{ value: "ALL", label: "All visibility" }, { value: "PUBLIC", label: "Public" }, { value: "UNLISTED", label: "Unlisted" }, { value: "PRIVATE", label: "Private" }]} />
        <button className="ui-btn" type="submit"><Search size={15} aria-hidden="true" /> Search</button>
        {filtered ? <button className="ui-btn ui-btn-ghost" type="button" onClick={clear}><X size={15} aria-hidden="true" /> Clear</button> : null}
      </form>
      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Playlists could not be loaded</strong><p>{error}</p></div></div> : null}
      <div className="ui-card admin-table-card">
        <div className="admin-table-toolbar">
          <p><strong>{result.total.toLocaleString("en")}</strong> {result.total === 1 ? "playlist" : "playlists"}{filtered ? " match these filters" : " across all owners"}</p>
          {loading ? <span className="admin-table-loading" aria-live="polite"><LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> Updating…</span> : null}
        </div>
        {result.items.length ? (
          <div className="admin-table-scroll">
            <table className="admin-table admin-playlist-table">
              <thead><tr><th scope="col">Playlist</th><th scope="col">Owner</th><th scope="col">Visibility</th><th scope="col">Updated</th><th scope="col"><span className="visually-hidden">Moderation</span></th></tr></thead>
              <tbody>
                {result.items.map((item) => {
                  const meta = visibilityMeta[item.visibility];
                  const VisibilityIcon = meta.icon;
                  const busy = pendingId === item.id;
                  return (
                    <tr key={item.id} data-pending={busy ? "true" : undefined}>
                      <td data-label="Playlist">
                        <div className="admin-identity">
                          <span className="admin-record-icon" aria-hidden="true"><ListMusic size={17} /></span>
                          <div><strong title={item.title}>{item.title}</strong><small><span className="admin-number">{item.trackCount} {item.trackCount === 1 ? "track" : "tracks"}</span>{item.description ? ` · ${item.description}` : ""}</small></div>
                        </div>
                      </td>
                      <td data-label="Owner">
                        {item.owner ? <div className="admin-identity admin-identity-compact">
                          <span className="ui-avatar" data-tone={avatarToneFor(item.owner.name)} aria-hidden="true">{initialsFor(item.owner.name, item.owner.email)}</span>
                          <div><strong title={item.owner.name}>{item.owner.name}</strong><small>{item.owner.status === "ACTIVE" ? item.owner.email : `${item.owner.email} · ${item.owner.status.toLowerCase()}`}</small></div>
                        </div> : <span className="ui-hint">Deleted account</span>}
                      </td>
                      <td data-label="Visibility">
                        <div className="admin-badge-stack">
                          <span className="ui-badge" data-tone={meta.tone}><VisibilityIcon size={12} aria-hidden="true" />{meta.label}</span>
                          {item.moderationStatus === "HIDDEN" ? <span className="ui-badge" data-tone="danger"><EyeOff size={12} aria-hidden="true" />Hidden by moderation</span> : null}
                        </div>
                      </td>
                      <td data-label="Updated"><time dateTime={new Date(item.updatedAt).toISOString()}>{updatedFormatter.format(new Date(item.updatedAt))}</time></td>
                      <td className="admin-table-actions admin-table-actions-wide">
                        {item.moderationStatus === "HIDDEN"
                          ? <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={busy} onClick={() => void moderate(item)}>{busy ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />} Restore</button>
                          : item.visibility !== "PRIVATE"
                            ? <button className="ui-btn ui-btn-danger-soft ui-btn-sm" type="button" disabled={busy} onClick={() => void moderate(item)}>{busy ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />} Hide</button>
                            : <span className="ui-hint" title="Private playlists are only visible to their owner.">No action</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ui-empty admin-table-empty">
            <span className="ui-empty-icon"><ListMusic size={24} aria-hidden="true" /></span>
            <h3>No playlists match</h3>
            <p>Try another title, description, or visibility filter.</p>
            {filtered ? <button className="ui-btn ui-btn-secondary" type="button" onClick={clear}>Clear filters</button> : null}
          </div>
        )}
        {result.pages > 1 ? (
          <div className="ui-pagination admin-table-footer">
            <span>Page {result.page} of {result.pages}</span>
            <div className="ui-pagination-controls">
              <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={loading || result.page <= 1} onClick={() => void load(result.page - 1)}>Previous</button>
              <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={loading || result.page >= result.pages} onClick={() => void load(result.page + 1)}>Next</button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
