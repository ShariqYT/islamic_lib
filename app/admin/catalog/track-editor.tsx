"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { showToast } from "@/app/ui/toast-viewport";

type TrackDetails = {
  _id: string;
  title: string;
  slug: string;
  primaryArtistId: string;
  primaryArtistName: string;
  primaryArtistStatus: string;
  albumId: string;
  albumTitle: string;
  albumStatus: string;
  language: string;
  transliteration: string;
  description: string;
  credits: string;
  releaseDate: string;
  status: "DRAFT" | "PUBLISHED" | "HIDDEN" | "TAKEN_DOWN";
  rightsDeclaration: boolean;
  offlineAllowed: boolean;
  durationSeconds: number;
  audioUrl: string;
  artworkUrl: string | null;
};

type EditFields = Pick<TrackDetails, "title" | "primaryArtistId" | "albumId" | "language" | "transliteration" | "description" | "credits" | "releaseDate" | "status"> & {
  lyrics: string;
  translation: string;
  translationLanguage: string;
};

type Option = { _id: string; name?: string; title?: string; status: string };

const catalogLanguages = ["Arabic", "Bengali", "English", "Malay", "Turkish", "Urdu", "Other"];
const translationLanguages = ["English", "Hindi", "Urdu", "Bengali", "Other"];

export function TrackEditor({ trackId, currentTitle, onUpdated, onStatusChange }: {
  trackId: string;
  currentTitle: string;
  onUpdated: () => Promise<void>;
  onStatusChange?: (status: TrackDetails["status"]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState<TrackDetails | null>(null);
  const [fields, setFields] = useState<EditFields | null>(null);
  const [artists, setArtists] = useState<Option[]>([]);
  const [albums, setAlbums] = useState<Option[]>([]);
  const [artistSearch, setArtistSearch] = useState("");
  const [selectedArtistLabel, setSelectedArtistLabel] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lyricsRef = useRef<HTMLTextAreaElement | null>(null);
  const translationRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open || details) return;
    let cancelled = false;
    void fetch(`/api/admin/catalog/tracks/${trackId}`, { cache: "no-store" })
      .then(async (response) => {
        const result: { item?: TrackDetails; lyrics?: string; translation?: string; translationLanguage?: string; error?: string } = await response.json();
        if (!response.ok || !result.item) throw new Error(result.error ?? "Could not load track details.");
        if (cancelled) return;
        setDetails(result.item);
        setSelectedArtistLabel(`${result.item.primaryArtistName} · ${result.item.primaryArtistStatus}`);
        setFields({
          title: result.item.title,
          primaryArtistId: result.item.primaryArtistId,
          albumId: result.item.albumId,
          language: result.item.language,
          transliteration: result.item.transliteration,
          description: result.item.description,
          credits: result.item.credits,
          releaseDate: result.item.releaseDate.slice(0, 10),
          status: result.item.status,
          lyrics: result.lyrics ?? "",
          translation: result.translation ?? "",
          translationLanguage: result.translationLanguage ?? "",
        });
      })
      .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load track details."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [details, open, trackId]);

  useEffect(() => {
    if (!open || !details) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ entity: "artists", purpose: "artist-options", ...(artistSearch.trim() ? { artistQuery: artistSearch.trim() } : {}) });
      void fetch(`/api/admin/catalog?${params}`, { cache: "no-store" })
        .then(async (response) => {
          const result: { items?: Option[]; error?: string } = await response.json();
          if (!response.ok) throw new Error(result.error ?? "Could not load artists.");
          if (!cancelled) setArtists(result.items ?? []);
        })
        .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load artists."); });
    }, 160);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [artistSearch, details, open]);

  useEffect(() => {
    if (!open || !fields?.primaryArtistId) return;
    let cancelled = false;
    const params = new URLSearchParams({ entity: "albums", purpose: "album-options", artistId: fields.primaryArtistId });
    void fetch(`/api/admin/catalog?${params}`, { cache: "no-store" })
      .then(async (response) => {
        const result: { items?: Option[]; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load albums.");
        if (!cancelled) setAlbums(result.items ?? []);
      })
      .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load albums."); });
    return () => { cancelled = true; };
  }, [fields?.primaryArtistId, open]);

  function update<K extends keyof EditFields>(key: K, value: EditFields[K]) {
    setFields((current) => current ? { ...current, [key]: value } : current);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fields) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/catalog/tracks/${trackId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      const result: { status?: TrackDetails["status"]; changed?: boolean; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save track changes.");
      if (result.status) {
        update("status", result.status);
        setDetails((current) => current ? { ...current, status: result.status! } : current);
        onStatusChange?.(result.status);
      }
      const savedMessage = result.changed ? "Track refinements saved." : "No changes to save.";
      setMessage(savedMessage);
      showToast(savedMessage, "success");
      await onUpdated();
    } catch (saveError) {
      const errorMessage = saveError instanceof Error ? saveError.message : "Could not save track changes.";
      setError(errorMessage);
      showToast(errorMessage, "error");
    } finally {
      setSaving(false);
    }
  }

  function insertTimestamp(field: "lyrics" | "translation") {
    const target = field === "lyrics" ? lyricsRef.current : translationRef.current;
    const seconds = audioRef.current?.currentTime;
    if (!target || seconds === undefined || !fields) return;
    const start = target.selectionStart;
    const lineStart = fields[field].lastIndexOf("\n", Math.max(0, start - 1)) + 1;
    const currentStamp = /^\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\]\s*/u.exec(fields[field].slice(lineStart));
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds) % 60;
    const milliseconds = String(Math.floor(seconds * 1_000) % 1_000).padStart(3, "0");
    const insertion = `[${minutes}:${String(remainingSeconds).padStart(2, "0")}.${milliseconds}] `;
    const replaceEnd = lineStart + (currentStamp?.[0].length ?? 0);
    update(field, `${fields[field].slice(0, lineStart)}${insertion}${fields[field].slice(replaceEnd)}`);
    requestAnimationFrame(() => {
      target.focus();
      target.setSelectionRange(lineStart + insertion.length, lineStart + insertion.length);
    });
  }

  return (
    <details className="catalog-track-editor" onToggle={(event) => { const nextOpen = event.currentTarget.open; setOpen(nextOpen); if (nextOpen && !details) setLoading(true); }}>
      <summary>Refine “{currentTitle}”</summary>
      {loading && <p className="review-uploader" aria-live="polite">Loading complete track details…</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {details && fields && <div className="catalog-track-editor-body">
        <div className="catalog-track-preview">
          {details.artworkUrl && <Image src={details.artworkUrl} alt={`Artwork for ${details.title}`} width={96} height={96} unoptimized />}
          <div><p className="eyebrow">CURRENT RECORDING · {formatDuration(details.durationSeconds)}</p><audio ref={audioRef} controls preload="metadata" crossOrigin="anonymous" src={details.audioUrl}>Your browser does not support audio playback.</audio></div>
        </div>
        <form className="catalog-record-form catalog-track-edit-form" onSubmit={(event) => void save(event)}>
          <div className="review-refine-grid">
            <label htmlFor={`edit-track-title-${trackId}`}>Nasheed title<input id={`edit-track-title-${trackId}`} required maxLength={180} value={fields.title} onChange={(event) => update("title", event.currentTarget.value)} /></label>
            <label htmlFor={`edit-track-artist-search-${trackId}`}>Find a primary artist<input id={`edit-track-artist-search-${trackId}`} type="search" maxLength={120} value={artistSearch} placeholder="Search the artist catalog" onChange={(event) => setArtistSearch(event.currentTarget.value)} /></label>
            <label htmlFor={`edit-track-artist-${trackId}`}>Primary artist<select id={`edit-track-artist-${trackId}`} required value={fields.primaryArtistId} onChange={(event) => { const primaryArtistId = event.currentTarget.value; const selected = artists.find((artist) => artist._id === primaryArtistId); if (selected) setSelectedArtistLabel(`${selected.name ?? selected.title} · ${selected.status}`); setAlbums([]); setFields((current) => current ? { ...current, primaryArtistId, albumId: "" } : current); }}><option value="">Choose an artist</option>{fields.primaryArtistId && !artists.some((artist) => artist._id === fields.primaryArtistId) && <option value={fields.primaryArtistId}>{selectedArtistLabel || `${details.primaryArtistName} · ${details.primaryArtistStatus}`}</option>}{artists.map((artist) => <option key={artist._id} value={artist._id}>{artist.name} · {artist.status}</option>)}</select></label>
            <label htmlFor={`edit-track-album-${trackId}`}>Album<select id={`edit-track-album-${trackId}`} value={fields.albumId} onChange={(event) => update("albumId", event.currentTarget.value)} disabled={!fields.primaryArtistId}><option value="">No album</option>{fields.albumId && !albums.some((album) => album._id === fields.albumId) && <option value={fields.albumId}>{details.albumTitle} · {details.albumStatus}</option>}{albums.map((album) => <option key={album._id} value={album._id}>{album.title} · {album.status}</option>)}</select></label>
            <label htmlFor={`edit-track-language-${trackId}`}>Language<select id={`edit-track-language-${trackId}`} value={fields.language} onChange={(event) => update("language", event.currentTarget.value)}>{catalogLanguages.map((language) => <option key={language}>{language}</option>)}</select></label>
            <label htmlFor={`edit-track-transliteration-${trackId}`}>Transliteration<input id={`edit-track-transliteration-${trackId}`} maxLength={300} value={fields.transliteration} onChange={(event) => update("transliteration", event.currentTarget.value)} /></label>
            <label htmlFor={`edit-track-release-${trackId}`}>Release date<input id={`edit-track-release-${trackId}`} type="date" value={fields.releaseDate} onChange={(event) => update("releaseDate", event.currentTarget.value)} /></label>
            <label className="review-refine-wide" htmlFor={`edit-track-description-${trackId}`}>Description<textarea id={`edit-track-description-${trackId}`} rows={3} maxLength={4_000} value={fields.description} onChange={(event) => update("description", event.currentTarget.value)} /></label>
            <label className="review-refine-wide" htmlFor={`edit-track-credits-${trackId}`}>Credits<textarea id={`edit-track-credits-${trackId}`} rows={2} maxLength={2_000} value={fields.credits} onChange={(event) => update("credits", event.currentTarget.value)} /></label>
            <label className="review-refine-wide" htmlFor={`edit-track-lyrics-${trackId}`}>Lyrics<textarea ref={lyricsRef} id={`edit-track-lyrics-${trackId}`} rows={8} maxLength={20_000} value={fields.lyrics} onChange={(event) => update("lyrics", event.currentTarget.value)} /></label>
            <div className="review-refine-wide review-timestamp-tools"><span>Keep existing <code>[mm:ss.mmm]</code> line and <code>&lt;mm:ss.mmm&gt;</code> word stamps, or add a line stamp from the audio preview.</span><button className="button button-outline" type="button" disabled={saving} onClick={() => insertTimestamp("lyrics")}>Insert current timestamp</button></div>
            <label className="review-refine-wide" htmlFor={`edit-track-translation-${trackId}`}>Translation<textarea ref={translationRef} id={`edit-track-translation-${trackId}`} rows={8} maxLength={20_000} value={fields.translation} onChange={(event) => update("translation", event.currentTarget.value)} /></label>
            <div className="review-refine-wide review-timestamp-tools">
              <label htmlFor={`edit-track-translation-language-${trackId}`}>Translation language<select id={`edit-track-translation-language-${trackId}`} value={fields.translationLanguage} onChange={(event) => update("translationLanguage", event.currentTarget.value)}><option value="">Not specified</option>{translationLanguages.map((language) => <option key={language}>{language}</option>)}</select></label>
              <button className="button button-outline" type="button" disabled={saving} onClick={() => insertTimestamp("translation")}>Insert current timestamp</button>
            </div>
            <p className="catalog-track-permission"><strong>Offline listening:</strong> {details.offlineAllowed ? "authorized by the submitter" : "not authorized by the submitter"}. This permission stays tied to the original upload declaration.</p>
            <label htmlFor={`edit-track-status-${trackId}`}>Visibility<select id={`edit-track-status-${trackId}`} value={fields.status} disabled={saving || fields.status === "TAKEN_DOWN"} onChange={(event) => update("status", event.currentTarget.value as EditFields["status"])}>{["DRAFT", "PUBLISHED", "HIDDEN", ...(fields.status === "TAKEN_DOWN" ? ["TAKEN_DOWN"] : [])].map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>
          </div>
          {fields.status === "TAKEN_DOWN" && <p className="review-uploader">Copyright takedowns must be handled in the rights review queue.</p>}
          {message && <p className="form-message form-success" role="status">{message}</p>}
          <p className="field-hint">The original rights declaration and audio file stay attached to the uploader’s review record. Update takedown decisions in the copyright queue.</p>
          <button className="button button-dark" type="submit" disabled={saving}>{saving ? "Saving refinements…" : "Save all refinements"}<span aria-hidden="true">→</span></button>
        </form>
      </div>}
    </details>
  );
}

function formatDuration(duration: number) {
  return `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`;
}
