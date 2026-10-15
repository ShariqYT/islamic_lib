"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { showToast } from "@/app/ui/toast-viewport";
import { TrackEditor } from "@/app/admin/catalog/track-editor";

type Entity = "tracks" | "artists" | "albums";
type Status = "DRAFT" | "PUBLISHED" | "HIDDEN" | "TAKEN_DOWN";
type RelatedEntity = { _id: string; name?: string; title?: string; slug: string; status: string };
type CatalogItem = {
  _id: string;
  name?: string;
  title?: string;
  slug: string;
  aliases?: string[];
  biography?: string;
  transliteration?: string;
  language?: string;
  releaseDate?: string | null;
  rightsDeclaration?: boolean;
  status: Status;
  updatedAt: string;
  primaryArtist?: RelatedEntity;
  album?: RelatedEntity | null;
};

const entityLabels: Record<Entity, string> = { tracks: "Tracks", artists: "Artists", albums: "Albums" };

export function CatalogManager({ initialEntity = "tracks" }: { initialEntity?: Entity }) {
  const [entity, setEntity] = useState<Entity>(initialEntity);
  const [status, setStatus] = useState<"ALL" | Status>("ALL");
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch(`/api/admin/catalog?entity=${entity}&status=${status}&page=${page}&limit=25`, { cache: "no-store" });
      const result: { items?: CatalogItem[]; total?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load catalog records.");
      setItems(result.items ?? []);
      setTotal(result.total ?? 0);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load catalog records.");
    } finally {
      setLoading(false);
    }
  }, [entity, page, status]);

  useEffect(() => {
    let cancelled = false;
    async function fetchRecords() {
      try {
        const response = await fetch(`/api/admin/catalog?entity=${entity}&status=${status}&page=${page}&limit=25`, { cache: "no-store" });
        const result: { items?: CatalogItem[]; total?: number; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load catalog records.");
        if (!cancelled) {
          setItems(result.items ?? []);
          setTotal(result.total ?? 0);
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load catalog records.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchRecords();
    return () => { cancelled = true; };
  }, [entity, page, status]);

  function changeEntity(next: Entity) {
    setLoading(true);
    setPage(1);
    setStatus("ALL");
    setEntity(next);
  }

  function changeStatus(next: "ALL" | Status) {
    setLoading(true);
    setPage(1);
    setStatus(next);
  }

  const refreshAfterCreate = useCallback(() => {
    setPage(1);
    setStatus("ALL");
    if (page === 1 && status === "ALL") {
      setLoading(true);
      void load();
    }
  }, [load, page, status]);

  return (
    <section className="catalog-manager" aria-label="Manage catalog records">
      <div className="review-tabs" role="group" aria-label="Choose catalog type">
        {(Object.keys(entityLabels) as Entity[]).map((item) => <button key={item} type="button" aria-pressed={entity === item} onClick={() => changeEntity(item)}>{entityLabels[item]}</button>)}
        <button className="review-refresh" type="button" disabled={loading} onClick={() => { setLoading(true); void load(); }}>Refresh</button>
      </div>
      <div className="catalog-manager-filters" role="group" aria-label="Filter catalog status">
        {(["ALL", "DRAFT", "PUBLISHED", "HIDDEN", ...(entity === "tracks" ? ["TAKEN_DOWN"] : [])] as Array<"ALL" | Status>).map((item) => <button key={item} type="button" aria-pressed={status === item} onClick={() => changeStatus(item)}>{item.replaceAll("_", " ")}</button>)}
      </div>
      <CatalogCreateForm entity={entity} onCreated={refreshAfterCreate} />
      <p className="catalog-manager-count">{total} {entityLabels[entity].toLowerCase()} · Page {page} of {Math.max(1, Math.ceil(total / 25))}</p>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {loading ? <p className="library-empty" aria-live="polite">Loading catalog records…</p> : items.length ? <div className="review-card-list">
        {items.map((item) => <CatalogRecordForm key={`${entity}-${item._id}`} entity={entity} item={item} onUpdated={load} />)}
      </div> : <div className="catalog-empty review-empty"><span className="empty-label">NO RECORDS</span><h2>No {entityLabels[entity].toLowerCase()} match this filter.</h2><p>Choose another status or catalog type.</p></div>}
      {!loading && total > 25 && <div className="library-pagination" aria-label="Catalog record pages">
        <button type="button" disabled={page === 1} onClick={() => { setLoading(true); setPage((current) => current - 1); }}>Previous</button>
        <span>Page {page} of {Math.ceil(total / 25)}</span>
        <button type="button" disabled={page >= Math.ceil(total / 25)} onClick={() => { setLoading(true); setPage((current) => current + 1); }}>Next</button>
      </div>}
    </section>
  );
}

function CatalogCreateForm({ entity, onCreated }: { entity: Entity; onCreated: () => void }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [artists, setArtists] = useState<Array<{ _id: string; name: string; status: string }>>([]);
  const [artistTotal, setArtistTotal] = useState(0);
  const [artistSearch, setArtistSearch] = useState("");
  const [selectedArtistId, setSelectedArtistId] = useState("");
  const [artistsLoading, setArtistsLoading] = useState(false);

  useEffect(() => {
    if (entity !== "albums") return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setArtistsLoading(true);
      const params = new URLSearchParams({ entity: "artists", purpose: "artist-options", artistQuery: artistSearch });
      void fetch(`/api/admin/catalog?${params.toString()}`, { cache: "no-store" })
        .then(async (response) => {
          const result: { items?: Array<{ _id: string; name: string; status: string }>; total?: number; error?: string } = await response.json();
          if (!response.ok) throw new Error(result.error ?? "Could not load artists.");
          if (!cancelled) {
            setArtists(result.items ?? []);
            setArtistTotal(result.total ?? 0);
          }
        })
        .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load artists."); })
        .finally(() => { if (!cancelled) setArtistsLoading(false); });
    }, 180);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [artistSearch, entity]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const data = entity === "artists" ? {
      name: form.get("name"),
      aliases: String(form.get("aliases") ?? "").split("\n").map((alias) => alias.trim()).filter(Boolean),
      biography: form.get("biography"),
    } : {
      title: form.get("title"),
      primaryArtistId: form.get("primaryArtistId"),
      releaseDate: form.get("releaseDate"),
    };
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/admin/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, data }),
      });
      const result: { slug?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not create this draft record.");
      formElement.reset();
      setSelectedArtistId("");
      setMessage(`Draft created${result.slug ? ` as ${result.slug}` : ""}. Review it before publishing.`);
      onCreated();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create this draft record.");
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="catalog-create-details">
      <summary>Create a draft {entity === "artists" ? "artist" : entity === "albums" ? "album" : "track"}</summary>
      {entity === "tracks" ? <p className="review-uploader">Track records are created from audio submissions after review, so rights and media checks stay attached to their source.</p> : <form className="catalog-record-form catalog-create-form" onSubmit={(event) => void create(event)}>
        {entity === "artists" ? <>
          <label htmlFor="new-catalog-artist-name">Artist name</label>
          <input id="new-catalog-artist-name" name="name" required minLength={2} maxLength={120} />
          <label htmlFor="new-catalog-artist-aliases">Aliases <span className="field-hint">one per line</span></label>
          <textarea id="new-catalog-artist-aliases" name="aliases" rows={3} maxLength={4_000} />
          <label htmlFor="new-catalog-artist-biography">Biography</label>
          <textarea id="new-catalog-artist-biography" name="biography" rows={4} maxLength={4_000} />
        </> : <>
          <label htmlFor="new-catalog-album-title">Album title</label>
          <input id="new-catalog-album-title" name="title" required minLength={1} maxLength={180} />
          <label htmlFor="new-catalog-album-artist-search">Find an artist</label>
          <input id="new-catalog-album-artist-search" type="search" value={artistSearch} maxLength={120} placeholder="Search by artist name" onChange={(event) => { setArtistSearch(event.currentTarget.value); setSelectedArtistId(""); }} />
          <label htmlFor="new-catalog-album-artist">Artist</label>
          <select id="new-catalog-album-artist" name="primaryArtistId" required value={selectedArtistId} onChange={(event) => setSelectedArtistId(event.currentTarget.value)} disabled={artistsLoading || artists.length === 0}>
            <option value="" disabled>{artistsLoading ? "Loading artists…" : "Choose an artist"}</option>
            {artists.map((artist) => <option key={artist._id} value={artist._id}>{artist.name} · {artist.status}</option>)}
          </select>
          {artistTotal > artists.length && <p className="review-uploader">{artistTotal} artists match; refine the search to narrow the list.</p>}
          {!artistsLoading && !artists.length && <p className="review-uploader">Create a draft artist first, then return to add an album.</p>}
          <label htmlFor="new-catalog-album-date">Release date <span className="field-hint">optional</span></label>
          <input id="new-catalog-album-date" name="releaseDate" type="date" />
        </>}
        {message && <p className="form-message form-success" role="status">{message}</p>}
        {error && <p className="form-message form-error" role="alert">{error}</p>}
        <button className="button button-dark" type="submit" disabled={pending || (entity === "albums" && (artistsLoading || artists.length === 0 || !selectedArtistId))}>{pending ? "Creating…" : "Create draft"}<span aria-hidden="true">→</span></button>
      </form>}
    </details>
  );
}

function CatalogRecordForm({ entity, item, onUpdated }: { entity: Entity; item: CatalogItem; onUpdated: () => Promise<void> }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status>(item.status);
  const takenDown = entity === "tracks" && item.status === "TAKEN_DOWN";
  const title = item.name ?? item.title ?? "Catalog record";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {};
    if (entity === "artists") {
      payload.name = form.get("name");
      payload.aliases = String(form.get("aliases") ?? "").split("\n").map((alias) => alias.trim()).filter(Boolean);
      payload.biography = form.get("biography");
    } else {
      payload.title = form.get("title");
      payload.releaseDate = form.get("releaseDate");
      if (entity === "tracks") {
        payload.transliteration = form.get("transliteration");
        payload.language = form.get("language");
      }
    }
    if (!takenDown) payload.status = form.get("status");

    try {
      const response = await fetch(`/api/admin/catalog/${entity}/${item._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: { status?: Status; changed?: boolean; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update this record.");
      if (result.status) setStatus(result.status);
      setMessage(result.changed ? "Catalog record saved." : "No changes to save.");
      await onUpdated();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not update this record.");
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    const detail = entity === "tracks"
      ? "Its favorites, listening history, lyrics, and playlist entries will also be removed. Tracks linked to a copyright report cannot be deleted."
      : entity === "albums"
        ? "Saved-album entries will also be removed. Albums with tracks cannot be deleted."
        : "Artist follows will also be removed. Artists with albums, tracks, or submissions cannot be deleted.";
    if (!window.confirm(`Permanently delete “${title}”? ${detail}`)) return;

    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/admin/catalog/${entity}/${item._id}`, { method: "DELETE" });
      const result: { deleted?: boolean; affectedPlaylists?: number; cleanupFailures?: number; error?: string } = await response.json();
      if (!response.ok || !result.deleted) throw new Error(result.error ?? "Could not delete this record.");
      if (result.cleanupFailures) {
        showToast("The catalog record was deleted, but some private media files could not be removed. Check the R2 bucket for orphaned objects.", "error");
      } else if (result.affectedPlaylists) {
        showToast(`The track was deleted and removed from ${result.affectedPlaylists} playlist${result.affectedPlaylists === 1 ? "" : "s"}.`, "info");
      }
      await onUpdated();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this record.");
      setPending(false);
    }
  }

  return (
    <article className="review-card catalog-record-card">
      <div className="review-card-top">
        <div><p className="eyebrow">{entity.slice(0, -1).toUpperCase()} · {item.status === "PUBLISHED" ? <Link href={`/${entity}/${item.slug}`}>{item.slug}</Link> : item.slug}</p><h2>{title}</h2>
          {item.primaryArtist && <p className="review-uploader">Artist: {item.primaryArtist.name ?? item.primaryArtist.title} · {item.primaryArtist.status}</p>}
          {item.album && <p className="review-uploader">Album: {item.album.title} · {item.album.status}</p>}
          {item.rightsDeclaration === false && <p className="form-message form-error">No rights declaration is recorded.</p>}
        </div>
        <span className={`status-pill status-${status.toLowerCase()}`}>{status.replaceAll("_", " ")}</span>
      </div>
      {entity === "tracks" ? <TrackEditor trackId={item._id} currentTitle={title} onUpdated={onUpdated} onStatusChange={setStatus} /> : <form className="catalog-record-form" onSubmit={(event) => void save(event)}>
        {entity === "artists" ? <>
          <label htmlFor={`catalog-name-${item._id}`}>Artist name</label>
          <input id={`catalog-name-${item._id}`} name="name" defaultValue={item.name} required minLength={2} maxLength={120} />
          <label htmlFor={`catalog-aliases-${item._id}`}>Aliases <span className="field-hint">one per line</span></label>
          <textarea id={`catalog-aliases-${item._id}`} name="aliases" rows={3} maxLength={4_000} defaultValue={(item.aliases ?? []).join("\n")} />
          <label htmlFor={`catalog-biography-${item._id}`}>Biography</label>
          <textarea id={`catalog-biography-${item._id}`} name="biography" rows={4} maxLength={4_000} defaultValue={item.biography ?? ""} />
        </> : <>
          <label htmlFor={`catalog-title-${item._id}`}>{entity === "albums" ? "Album title" : "Track title"}</label>
          <input id={`catalog-title-${item._id}`} name="title" defaultValue={item.title} required minLength={1} maxLength={180} />
          <label htmlFor={`catalog-release-date-${item._id}`}>Release date</label>
          <input id={`catalog-release-date-${item._id}`} name="releaseDate" type="date" defaultValue={item.releaseDate?.slice(0, 10) ?? ""} />
        </>}
        <label htmlFor={`catalog-status-${item._id}`}>Visibility status</label>
        <select id={`catalog-status-${item._id}`} name="status" value={status} disabled={pending || takenDown} onChange={(event) => setStatus(event.currentTarget.value as Status)}>
          {(["DRAFT", "PUBLISHED", "HIDDEN", ...(takenDown ? ["TAKEN_DOWN"] : [])] as Status[]).map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}
        </select>
        {takenDown && <p className="review-uploader">This rights takedown can only be changed through the copyright review queue.</p>}
        {message && <p className="form-message form-success" role="status">{message}</p>}
        {error && <p className="form-message form-error" role="alert">{error}</p>}
        <button className="button button-dark" type="submit" disabled={pending}>{pending ? "Saving…" : "Save record"}<span aria-hidden="true">→</span></button>
      </form>}
      {(status === "DRAFT" || status === "HIDDEN") && <button className="button button-outline catalog-delete-button" type="button" disabled={pending} onClick={() => void remove()}>{pending ? "Deleting…" : `Delete ${entity.slice(0, -1)}`}</button>}
    </article>
  );
}
