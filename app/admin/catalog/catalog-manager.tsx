"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import * as Accordion from "@radix-ui/react-accordion";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ChevronDown, CircleAlert, Disc3, ExternalLink, Info, LoaderCircle, Mic2, Music2, Plus, RefreshCw, Save, Search, Trash2, X,
} from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { SelectField } from "@/app/ui/select";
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

const PAGE_SIZE = 25;
const entityLabels: Record<Entity, { plural: string; singular: string; icon: typeof Music2 }> = {
  tracks: { plural: "Tracks", singular: "track", icon: Music2 },
  artists: { plural: "Artists", singular: "artist", icon: Mic2 },
  albums: { plural: "Albums", singular: "album", icon: Disc3 },
};
const catalogStatusLabels: Record<Status, string> = { DRAFT: "Draft", PUBLISHED: "Published", HIDDEN: "Hidden", TAKEN_DOWN: "Taken down" };
const statusTones: Record<Status, string | undefined> = { DRAFT: undefined, PUBLISHED: "success", HIDDEN: "warning", TAKEN_DOWN: "danger" };
const updatedFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function recordsUrl(entity: Entity, status: "ALL" | Status, page: number, query: string) {
  const params = new URLSearchParams({ entity, status, page: String(page), limit: String(PAGE_SIZE) });
  if (query) params.set("q", query);
  return `/api/admin/catalog?${params.toString()}`;
}

export function CatalogManager({ initialEntity = "tracks", initialQuery = "" }: { initialEntity?: Entity; initialQuery?: string }) {
  const [entity, setEntity] = useState<Entity>(initialEntity);
  const [status, setStatus] = useState<"ALL" | Status>("ALL");
  const [queryDraft, setQueryDraft] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openRecord, setOpenRecord] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch(recordsUrl(entity, status, page, query), { cache: "no-store" });
      const result: { items?: CatalogItem[]; total?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load catalog records.");
      setItems(result.items ?? []);
      setTotal(result.total ?? 0);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load catalog records.");
    } finally {
      setLoading(false);
    }
  }, [entity, page, query, status]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(recordsUrl(entity, status, page, query), { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result: { items?: CatalogItem[]; total?: number; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load catalog records.");
        if (controller.signal.aborted) return;
        setItems(result.items ?? []);
        setTotal(result.total ?? 0);
      })
      .catch((loadError: unknown) => { if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : "Could not load catalog records."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [entity, page, query, status]);

  function resetView() {
    setLoading(true);
    setError("");
    setOpenRecord("");
    setPage(1);
  }

  function changeEntity(next: Entity) {
    if (next === entity) return;
    resetView();
    setStatus("ALL");
    setQueryDraft("");
    setQuery("");
    setEntity(next);
    window.history.replaceState(null, "", `/admin/catalog?entity=${next}`);
  }

  function changeStatus(next: string) {
    resetView();
    setStatus(next as "ALL" | Status);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetView();
    setQuery(queryDraft.trim());
  }

  function clearSearch() {
    resetView();
    setQueryDraft("");
    setQuery("");
  }

  const afterCreate = useCallback(() => {
    setOpenRecord("");
    if (page === 1 && status === "ALL" && !query) {
      setLoading(true);
      void load();
    } else {
      resetView();
      setStatus("ALL");
      setQueryDraft("");
      setQuery("");
    }
  }, [load, page, query, status]);

  const label = entityLabels[entity];
  const EmptyIcon = label.icon;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const statusOptions = [
    { value: "ALL", label: "All statuses" },
    { value: "DRAFT", label: "Draft" },
    { value: "PUBLISHED", label: "Published" },
    { value: "HIDDEN", label: "Hidden" },
    ...(entity === "tracks" ? [{ value: "TAKEN_DOWN", label: "Taken down" }] : []),
  ];

  return (
    <section className="admin-section" aria-label="Manage catalog records">
      <div className="admin-queue-toolbar">
        <div className="ui-tabs-list" role="group" aria-label="Choose catalog type">
          {(Object.keys(entityLabels) as Entity[]).map((item) => {
            const Icon = entityLabels[item].icon;
            return <button key={item} className="ui-tab" type="button" aria-pressed={entity === item} onClick={() => changeEntity(item)}><Icon size={15} aria-hidden="true" /> {entityLabels[item].plural}</button>;
          })}
        </div>
        <div className="admin-queue-toolbar-actions">
          {entity === "tracks"
            ? <span className="admin-toolbar-note"><Info size={14} aria-hidden="true" /> New tracks come from approved submissions</span>
            : <button className="ui-btn ui-btn-sm" type="button" onClick={() => setCreateOpen(true)}><Plus size={15} aria-hidden="true" /> New {label.singular}</button>}
        </div>
      </div>

      <form className="ui-card admin-filter-bar" onSubmit={search} role="search">
        <label className="visually-hidden" htmlFor="catalog-search">Search {label.plural.toLowerCase()}</label>
        <span className="ui-input-icon admin-filter-search">
          <Search size={16} aria-hidden="true" />
          <input id="catalog-search" className="ui-input" type="search" value={queryDraft} maxLength={120} placeholder={entity === "artists" ? "Search by artist name, alias, or slug" : entity === "albums" ? "Search by album title or slug" : "Search by title, transliteration, or slug"} onChange={(event) => setQueryDraft(event.currentTarget.value)} />
        </span>
        <SelectField aria-label="Visibility status" value={status} onValueChange={changeStatus} options={statusOptions} className="admin-filter-select" />
        <button className="ui-btn" type="submit"><Search size={15} aria-hidden="true" /> Search</button>
        {query ? <button className="ui-btn ui-btn-ghost" type="button" onClick={clearSearch}><X size={15} aria-hidden="true" /> Clear</button> : null}
        <button className="ui-icon-btn" type="button" aria-label="Refresh records" title="Refresh records" disabled={loading} onClick={() => { setLoading(true); void load(); }}><RefreshCw className={loading ? "ui-spinner" : undefined} size={16} aria-hidden="true" /></button>
      </form>

      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Catalog records could not be loaded</strong><p>{error}</p></div></div> : null}

      <div className="ui-card admin-table-card">
        <div className="admin-table-toolbar">
          <p><strong>{total.toLocaleString("en")}</strong> {total === 1 ? label.singular : label.plural.toLowerCase()}{query ? ` matching “${query}”` : ""}{status !== "ALL" ? ` · ${catalogStatusLabels[status].toLowerCase()}` : ""}</p>
          {loading ? <span className="admin-table-loading" aria-live="polite"><LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> Loading…</span> : <span className="admin-table-hint">Select a record to edit it</span>}
        </div>
        {loading && !items.length ? (
          <div className="admin-table-placeholder" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <span className="ui-skeleton" key={index} />)}</div>
        ) : items.length ? (
          <Accordion.Root type="single" collapsible value={openRecord} onValueChange={setOpenRecord} className="admin-record-list">
            {items.map((item) => <CatalogRecord key={`${entity}-${item._id}`} entity={entity} item={item} open={openRecord === item._id} onUpdated={load} onDeleted={() => { setOpenRecord(""); setLoading(true); void load(); }} />)}
          </Accordion.Root>
        ) : (
          <div className="ui-empty admin-table-empty">
            <span className="ui-empty-icon"><EmptyIcon size={24} aria-hidden="true" /></span>
            <h3>No {label.plural.toLowerCase()} match</h3>
            <p>{query || status !== "ALL" ? "Try another search or visibility status." : entity === "tracks" ? "Approved submissions become catalog tracks." : `Create a draft ${label.singular} to get started.`}</p>
            {query || status !== "ALL" ? <button className="ui-btn ui-btn-secondary" type="button" onClick={() => { resetView(); setStatus("ALL"); setQueryDraft(""); setQuery(""); }}>Clear filters</button> : null}
          </div>
        )}
        {total > PAGE_SIZE ? (
          <div className="ui-pagination admin-table-footer">
            <span>Page {page} of {pages}</span>
            <div className="ui-pagination-controls">
              <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={loading || page === 1} onClick={() => { resetView(); setPage(page - 1); }}>Previous</button>
              <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={loading || page >= pages} onClick={() => { resetView(); setPage(page + 1); }}>Next</button>
            </div>
          </div>
        ) : null}
      </div>

      {entity !== "tracks" ? <CatalogCreateDialog entity={entity} open={createOpen} onOpenChange={setCreateOpen} onCreated={afterCreate} /> : null}
    </section>
  );
}

function CatalogRecord({ entity, item, open, onUpdated, onDeleted }: { entity: Entity; item: CatalogItem; open: boolean; onUpdated: () => Promise<void>; onDeleted: () => void }) {
  const [status, setStatus] = useState<Status>(item.status);
  const title = item.name ?? item.title ?? "Catalog record";
  const Icon = entityLabels[entity].icon;
  const meta = [
    item.primaryArtist ? (item.primaryArtist.name ?? item.primaryArtist.title) : null,
    item.album ? item.album.title : null,
    item.language ?? null,
    entity === "artists" && item.aliases?.length ? `${item.aliases.length} ${item.aliases.length === 1 ? "alias" : "aliases"}` : null,
  ].filter(Boolean).join(" · ");

  return (
    <Accordion.Item value={item._id} className="admin-record" data-open={open ? "true" : undefined}>
      <Accordion.Header className="admin-record-header">
        <Accordion.Trigger className="admin-record-trigger">
          <span className="admin-record-icon" data-entity={entity} aria-hidden="true"><Icon size={17} /></span>
          <span className="admin-record-copy">
            <strong>{title}</strong>
            <small>{meta || `/${entity}/${item.slug}`}</small>
          </span>
          {item.rightsDeclaration === false ? <span className="ui-badge" data-tone="danger">No rights declaration</span> : null}
          <span className="ui-badge ui-badge-dot" data-tone={statusTones[status]}>{catalogStatusLabels[status]}</span>
          <time className="admin-record-updated" dateTime={item.updatedAt}>Updated {updatedFormatter.format(new Date(item.updatedAt))}</time>
          <ChevronDown className="admin-record-chevron" size={17} aria-hidden="true" />
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Content className="ui-accordion-content admin-record-content">
        <div className="admin-record-body">
          {entity === "tracks"
            ? <TrackEditor trackId={item._id} onUpdated={onUpdated} onStatusChange={setStatus} />
            : <CatalogRecordForm entity={entity} item={item} status={status} onStatusChange={setStatus} onUpdated={onUpdated} />}
          <CatalogRecordFooter entity={entity} item={item} status={status} title={title} onDeleted={onDeleted} />
        </div>
      </Accordion.Content>
    </Accordion.Item>
  );
}

function CatalogRecordFooter({ entity, item, status, title, onDeleted }: { entity: Entity; item: CatalogItem; status: Status; title: string; onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const deletable = status === "DRAFT" || status === "HIDDEN";
  // Published tracks can be removed in one step: they are hidden first (the server only deletes hidden or draft records).
  const unpublishAndDelete = entity === "tracks" && status === "PUBLISHED";

  async function remove() {
    const detail = entity === "tracks"
      ? "Its audio and cover art are deleted from storage, and its favorites, listening history, lyrics, and playlist entries are removed. Tracks linked to a copyright report can’t be deleted."
      : entity === "albums"
        ? "Saved-album entries are removed too, and its cover art is deleted from storage. Albums that still have tracks can’t be deleted."
        : "Artist follows are removed too. Artists with albums, tracks, or submissions can’t be deleted.";
    if (!await confirmAction({
      title: unpublishAndDelete ? `Unpublish and permanently delete “${title}”?` : `Permanently delete “${title}”?`,
      description: `${unpublishAndDelete ? "The recording is taken off the public catalog first. " : ""}${detail} This can’t be undone.`,
      confirmLabel: unpublishAndDelete ? "Unpublish and delete" : `Delete ${entityLabels[entity].singular}`,
      tone: "danger",
    })) return;
    setDeleting(true);
    try {
      if (unpublishAndDelete) {
        const hide = await fetch(`/api/admin/catalog/${entity}/${item._id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "HIDDEN" }) });
        const hidden: { error?: string } = await hide.json().catch(() => ({}));
        if (!hide.ok) throw new Error(hidden.error ?? "Could not unpublish this track before deleting it.");
      }
      const response = await fetch(`/api/admin/catalog/${entity}/${item._id}`, { method: "DELETE" });
      const result: { deleted?: boolean; affectedPlaylists?: number; cleanupFailures?: number; error?: string } = await response.json();
      if (!response.ok || !result.deleted) throw new Error(result.error ?? "Could not delete this record.");
      if (result.cleanupFailures) showToast(`“${title}” was deleted`, "warning", { description: "Some files could not be removed from storage yet. Check the R2 bucket for orphaned objects.", duration: 8000 });
      else showToast(`“${title}” was deleted`, "success", { description: [entity === "tracks" ? "Audio and cover art removed from storage." : null, result.affectedPlaylists ? `Removed from ${result.affectedPlaylists} playlist${result.affectedPlaylists === 1 ? "" : "s"}.` : null].filter(Boolean).join(" ") || undefined });
      onDeleted();
    } catch (deleteError) {
      showToast(deleteError instanceof Error ? deleteError.message : "Could not delete this record.", "error");
      setDeleting(false);
    }
  }

  return (
    <div className="admin-record-footer">
      {status === "PUBLISHED" ? <Link className="ui-btn ui-btn-ghost ui-btn-sm" href={`/${entity}/${item.slug}`} target="_blank"><ExternalLink size={14} aria-hidden="true" /> View public page</Link> : <span className="ui-hint">/{entity}/{item.slug}</span>}
      {deletable || unpublishAndDelete
        ? <button className="ui-btn ui-btn-danger-soft ui-btn-sm" type="button" disabled={deleting} onClick={() => void remove()}>{deleting ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <Trash2 size={14} aria-hidden="true" />} {unpublishAndDelete ? "Unpublish and delete" : `Delete ${entityLabels[entity].singular}`}</button>
        : <span className="ui-hint">{status === "TAKEN_DOWN" ? "Recordings taken down after a rights report are kept for the rights history." : `Hide or unpublish this ${entityLabels[entity].singular} to enable deletion.`}</span>}
    </div>
  );
}

function CatalogRecordForm({ entity, item, status, onStatusChange, onUpdated }: { entity: Exclude<Entity, "tracks">; item: CatalogItem; status: Status; onStatusChange: (status: Status) => void; onUpdated: () => Promise<void> }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = { status };
    if (entity === "artists") {
      payload.name = form.get("name");
      payload.aliases = String(form.get("aliases") ?? "").split("\n").map((alias) => alias.trim()).filter(Boolean);
      payload.biography = form.get("biography");
    } else {
      payload.title = form.get("title");
      payload.releaseDate = form.get("releaseDate");
    }
    try {
      const response = await fetch(`/api/admin/catalog/${entity}/${item._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: { status?: Status; changed?: boolean; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update this record.");
      if (result.status) onStatusChange(result.status);
      showToast(result.changed ? "Catalog record saved" : "No changes to save", result.changed ? "success" : "info");
      await onUpdated();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Could not update this record.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="admin-form-grid" onSubmit={(event) => void save(event)}>
      {entity === "artists" ? <>
        <div className="ui-field"><label className="ui-label" htmlFor={`catalog-name-${item._id}`}>Artist name</label><input className="ui-input" id={`catalog-name-${item._id}`} name="name" defaultValue={item.name} required minLength={2} maxLength={120} /></div>
        <div className="ui-field"><label className="ui-label" id={`catalog-status-label-${item._id}`}>Visibility</label><SelectField aria-labelledby={`catalog-status-label-${item._id}`} value={status} onValueChange={(value) => onStatusChange(value as Status)} disabled={pending} options={(["DRAFT", "PUBLISHED", "HIDDEN"] as Status[]).map((option) => ({ value: option, label: catalogStatusLabels[option] }))} /></div>
        <div className="ui-field"><label className="ui-label" htmlFor={`catalog-aliases-${item._id}`}>Aliases <small>One per line</small></label><textarea className="ui-textarea" id={`catalog-aliases-${item._id}`} name="aliases" rows={4} maxLength={4_000} defaultValue={(item.aliases ?? []).join("\n")} /></div>
        <div className="ui-field"><label className="ui-label" htmlFor={`catalog-biography-${item._id}`}>Biography</label><textarea className="ui-textarea" id={`catalog-biography-${item._id}`} name="biography" rows={4} maxLength={4_000} defaultValue={item.biography ?? ""} /></div>
      </> : <>
        <div className="ui-field"><label className="ui-label" htmlFor={`catalog-title-${item._id}`}>Album title</label><input className="ui-input" id={`catalog-title-${item._id}`} name="title" defaultValue={item.title} required minLength={1} maxLength={180} /></div>
        <div className="ui-field"><label className="ui-label" htmlFor={`catalog-release-date-${item._id}`}>Release date</label><input className="ui-input" id={`catalog-release-date-${item._id}`} name="releaseDate" type="date" defaultValue={item.releaseDate?.slice(0, 10) ?? ""} /></div>
        <div className="ui-field"><label className="ui-label" id={`catalog-status-label-${item._id}`}>Visibility</label><SelectField aria-labelledby={`catalog-status-label-${item._id}`} value={status} onValueChange={(value) => onStatusChange(value as Status)} disabled={pending} options={(["DRAFT", "PUBLISHED", "HIDDEN"] as Status[]).map((option) => ({ value: option, label: catalogStatusLabels[option] }))} /></div>
        {item.primaryArtist ? <div className="ui-field"><span className="ui-label">Primary artist</span><p className="admin-readonly">{item.primaryArtist.name ?? item.primaryArtist.title}<span className="ui-badge" data-tone={item.primaryArtist.status === "PUBLISHED" ? "success" : undefined}>{catalogStatusLabels[item.primaryArtist.status as Status] ?? item.primaryArtist.status}</span></p></div> : null}
      </>}
      {error ? <div className="ui-alert admin-form-wide" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Could not save</strong><p>{error}</p></div></div> : null}
      <div className="admin-form-footer admin-form-wide">
        <p className="ui-hint">Published {entity} appear in public search, browse, and detail pages.</p>
        <button className="ui-btn" type="submit" disabled={pending}>{pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />} Save changes</button>
      </div>
    </form>
  );
}

function CatalogCreateDialog({ entity, open, onOpenChange, onCreated }: { entity: Exclude<Entity, "tracks">; open: boolean; onOpenChange: (open: boolean) => void; onCreated: () => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content className="ui-dialog ui-dialog-wide">
          <Dialog.Close asChild><button className="ui-icon-btn ui-dialog-close" type="button" aria-label="Close"><X size={17} aria-hidden="true" /></button></Dialog.Close>
          <span className="ui-dialog-icon" aria-hidden="true">{entity === "artists" ? <Mic2 size={22} /> : <Disc3 size={22} />}</span>
          <Dialog.Title className="ui-dialog-title">New draft {entity === "artists" ? "artist" : "album"}</Dialog.Title>
          <Dialog.Description className="ui-dialog-description">Drafts stay private until you publish them from the catalog list.</Dialog.Description>
          <CatalogCreateForm entity={entity} onCancel={() => onOpenChange(false)} onCreated={() => { onOpenChange(false); onCreated(); }} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CatalogCreateForm({ entity, onCancel, onCreated }: { entity: Exclude<Entity, "tracks">; onCancel: () => void; onCreated: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [artists, setArtists] = useState<Array<{ _id: string; name: string; status: string }>>([]);
  const [artistTotal, setArtistTotal] = useState(0);
  const [artistSearch, setArtistSearch] = useState("");
  const [selectedArtistId, setSelectedArtistId] = useState("");
  const [artistsLoading, setArtistsLoading] = useState(entity === "albums");

  useEffect(() => {
    if (entity !== "albums") return;
    let cancelled = false;
    const timer = setTimeout(() => {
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
    const form = new FormData(event.currentTarget);
    const data = entity === "artists" ? {
      name: form.get("name"),
      aliases: String(form.get("aliases") ?? "").split("\n").map((alias) => alias.trim()).filter(Boolean),
      biography: form.get("biography"),
    } : {
      title: form.get("title"),
      primaryArtistId: selectedArtistId,
      releaseDate: form.get("releaseDate"),
    };
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, data }),
      });
      const result: { slug?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not create this draft record.");
      showToast(`Draft ${entity === "artists" ? "artist" : "album"} created`, "success", { description: result.slug ? `Saved as /${entity}/${result.slug}. Review it before publishing.` : "Review it before publishing." });
      onCreated();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create this draft record.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="ui-dialog-body admin-dialog-form" onSubmit={(event) => void create(event)}>
      {entity === "artists" ? <>
        <div className="ui-field"><label className="ui-label" htmlFor="new-catalog-artist-name">Artist name</label><input className="ui-input" id="new-catalog-artist-name" name="name" required minLength={2} maxLength={120} autoFocus /></div>
        <div className="ui-field"><label className="ui-label" htmlFor="new-catalog-artist-aliases">Aliases <small>Optional · one per line</small></label><textarea className="ui-textarea" id="new-catalog-artist-aliases" name="aliases" rows={3} maxLength={4_000} /></div>
        <div className="ui-field"><label className="ui-label" htmlFor="new-catalog-artist-biography">Biography <small>Optional</small></label><textarea className="ui-textarea" id="new-catalog-artist-biography" name="biography" rows={4} maxLength={4_000} /></div>
      </> : <>
        <div className="ui-field"><label className="ui-label" htmlFor="new-catalog-album-title">Album title</label><input className="ui-input" id="new-catalog-album-title" name="title" required minLength={1} maxLength={180} autoFocus /></div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="new-catalog-album-artist-search">Primary artist <small>{artistsLoading ? "Loading…" : `${artistTotal} available`}</small></label>
          <span className="ui-input-icon"><Search size={16} aria-hidden="true" /><input className="ui-input" id="new-catalog-album-artist-search" type="search" value={artistSearch} maxLength={120} placeholder="Search by artist name" onChange={(event) => { setArtistSearch(event.currentTarget.value); setSelectedArtistId(""); setArtistsLoading(true); }} /></span>
          <SelectField aria-label="Choose the album artist" value={selectedArtistId} onValueChange={setSelectedArtistId} disabled={artistsLoading || artists.length === 0} required options={[{ value: "", label: artistsLoading ? "Loading artists…" : artists.length ? "Choose an artist" : "No artists match", disabled: true }, ...artists.map((artist) => ({ value: artist._id, label: artist.name, description: catalogStatusLabels[artist.status as Status] ?? artist.status }))]} />
          {artistTotal > artists.length ? <p className="ui-hint">{artistTotal} artists match; refine the search to narrow the list.</p> : null}
          {!artistsLoading && !artists.length && !artistSearch ? <p className="ui-hint">Create a draft artist first, then return to add an album.</p> : null}
        </div>
        <div className="ui-field"><label className="ui-label" htmlFor="new-catalog-album-date">Release date <small>Optional</small></label><input className="ui-input" id="new-catalog-album-date" name="releaseDate" type="date" /></div>
      </>}
      {error ? <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Could not create the draft</strong><p>{error}</p></div></div> : null}
      <div className="ui-dialog-actions">
        <button className="ui-btn ui-btn-secondary" type="button" onClick={onCancel}>Cancel</button>
        <button className="ui-btn" type="submit" disabled={pending || (entity === "albums" && (artistsLoading || !selectedArtistId))}>{pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />} Create draft</button>
      </div>
    </form>
  );
}
