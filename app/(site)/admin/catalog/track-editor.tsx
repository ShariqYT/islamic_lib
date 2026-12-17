"use client";
import { Checkbox } from "@/app/ui/checkbox";
import { useI18n } from "@/app/ui/i18n";


import Image from "next/image";
import { InstrumentationSelect, MoodPicker } from "@/app/ui/sound-fields";
import { RecordingTypeSelect } from "@/app/ui/recording-type-select";
import type { RecordingType } from "@/lib/catalog/recording-type";
import type { Mood } from "@/lib/catalog/sound";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleAlert, Headphones, Info, LoaderCircle, Save, Search, ShieldCheck, FileText as ContextIcon, Stamp, X } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { SelectField } from "@/app/ui/select";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { MediaManager, type MediaChange } from "@/app/(site)/admin/media-manager";

type TrackStatus = "DRAFT" | "PUBLISHED" | "HIDDEN" | "TAKEN_DOWN";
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
  status: TrackStatus;
  rightsDeclaration: boolean;
  offlineAllowed: boolean;
  downloadAllowed: boolean;
  recordingType: RecordingType;
  instrumentation: string;
  moods: Mood[];
  durationSeconds: number;
  audioUrl: string | null;
  /** Starter-catalog track seeded without a recording (scripts/seed-catalog.mjs). */
  awaitingAudio?: boolean;
  artworkUrl: string | null;
  hasArtwork?: boolean;
};

type EditFields = Pick<TrackDetails, "slug" | "title" | "primaryArtistId" | "albumId" | "language" | "transliteration" | "description" | "credits" | "releaseDate" | "status" | "offlineAllowed" | "downloadAllowed" | "recordingType" | "instrumentation" | "moods"> & {
  lyrics: string;
  translation: string;
  translationLanguage: string;
};

type Option = { _id: string; name?: string; title?: string; status: string };

const statusLabels: Record<string, string> = { DRAFT: "Draft", PUBLISHED: "Published", HIDDEN: "Hidden", TAKEN_DOWN: "Taken down" };
const catalogLanguages = ["Arabic", "Bengali", "English", "Malay", "Turkish", "Urdu", "Other"].map((language) => ({ value: language, label: language }));
const translationLanguages = [{ value: "", label: "Not specified" }, ...["English", "Hindi", "Urdu", "Bengali", "Other"].map((language) => ({ value: language, label: language }))];

/** Full track editor. Mounted when its catalog row opens, so it loads the private details on demand. */
export function TrackEditor({ trackId, onUpdated, onStatusChange }: {
  trackId: string;
  onUpdated: () => Promise<void>;
  onStatusChange?: (status: TrackStatus) => void;
}) {
  const { t } = useI18n();
  const [details, setDetails] = useState<TrackDetails | null>(null);
  const [fields, setFields] = useState<EditFields | null>(null);
  const [artists, setArtists] = useState<Option[]>([]);
  const [albums, setAlbums] = useState<Option[]>([]);
  const [artistSearch, setArtistSearch] = useState("");
  const [selectedArtistLabel, setSelectedArtistLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lyricsRef = useRef<HTMLTextAreaElement | null>(null);
  const translationRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/admin/catalog/tracks/${trackId}`, { cache: "no-store" })
      .then(async (response) => {
        const result: { item?: TrackDetails; lyrics?: string; translation?: string; translationLanguage?: string; error?: string } = await response.json();
        if (!response.ok || !result.item) throw new Error(result.error ?? "Could not load track details.");
        if (cancelled) return;
        setDetails(result.item);
        setSelectedArtistLabel(result.item.primaryArtistName);
        setFields({
          title: result.item.title,
          slug: result.item.slug,
          primaryArtistId: result.item.primaryArtistId,
          albumId: result.item.albumId,
          language: result.item.language,
          transliteration: result.item.transliteration,
          description: result.item.description,
          credits: result.item.credits,
          releaseDate: result.item.releaseDate.slice(0, 10),
          status: result.item.status,
          offlineAllowed: result.item.offlineAllowed,
          downloadAllowed: result.item.downloadAllowed === true,
          recordingType: result.item.recordingType ?? "NASHEED",
          instrumentation: result.item.instrumentation ?? "",
          moods: result.item.moods ?? [],
          lyrics: result.lyrics ?? "",
          translation: result.translation ?? "",
          translationLanguage: result.translationLanguage ?? "",
        });
      })
      .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load track details."); });
    return () => { cancelled = true; };
  }, [trackId]);

  const detailsLoaded = Boolean(details);
  useEffect(() => {
    if (!detailsLoaded) return;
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
  }, [artistSearch, detailsLoaded]);

  const primaryArtistId = fields?.primaryArtistId;
  useEffect(() => {
    if (!primaryArtistId) return;
    let cancelled = false;
    const params = new URLSearchParams({ entity: "albums", purpose: "album-options", artistId: primaryArtistId });
    void fetch(`/api/admin/catalog?${params}`, { cache: "no-store" })
      .then(async (response) => {
        const result: { items?: Option[]; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load albums.");
        if (!cancelled) setAlbums(result.items ?? []);
      })
      .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load albums."); });
    return () => { cancelled = true; };
  }, [primaryArtistId]);

  function update<K extends keyof EditFields>(key: K, value: EditFields[K]) {
    setFields((current) => current ? { ...current, [key]: value } : current);
  }

  function chooseArtist(nextArtistId: string) {
    const selected = artists.find((artist) => artist._id === nextArtistId);
    if (selected) setSelectedArtistLabel(selected.name ?? selected.title ?? "");
    setAlbums([]);
    setFields((current) => current ? { ...current, primaryArtistId: nextArtistId, albumId: "" } : current);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fields) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/catalog/tracks/${trackId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      const result: { status?: TrackStatus; changed?: boolean; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save track changes.");
      if (result.status) {
        const nextStatus = result.status;
        update("status", nextStatus);
        setDetails((current) => current ? { ...current, status: nextStatus } : current);
        onStatusChange?.(nextStatus);
      }
      setDetails((current) => current ? { ...current, offlineAllowed: fields.offlineAllowed } : current);
      showToast(result.changed ? "Track saved" : "No changes to save", result.changed ? "success" : "info", result.changed ? { description: fields.title } : undefined);
      await onUpdated();
    } catch (saveError) {
      const errorMessage = saveError instanceof Error ? saveError.message : "Could not save track changes.";
      setError(errorMessage);
      showToast(errorMessage, "error");
    } finally {
      setSaving(false);
    }
  }

  async function generateLyrics() {
    if (!fields) return;
    if (!await confirmAction({
      title: "Generate synced lyrics from the recording?",
      description: "The audio is transcribed with word timings and replaces the lyrics field so you can correct it. Nothing is published until you save.",
      confirmLabel: "Generate lyrics",
    })) return;
    setGenerating(true);
    try {
      const response = await fetch("/api/admin/lyrics/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: "tracks", id: trackId, language: fields.language }),
      });
      const result: { lyrics?: string; lineCount?: number; error?: string } = await response.json();
      if (!response.ok || !result.lyrics) throw new Error(result.error ?? "Lyrics could not be generated.");
      update("lyrics", result.lyrics);
      showToast("Synced lyrics generated", "success", { description: `${result.lineCount ?? 0} timed lines · review the words, then save the track.` });
    } catch (generateError) {
      showToast(generateError instanceof Error ? generateError.message : "Lyrics could not be generated.", "error");
    } finally {
      setGenerating(false);
    }
  }

  function onMediaChanged(change: MediaChange) {
    setDetails((current) => {
      if (!current) return current;
      if (change.kind === "artwork") return { ...current, artworkUrl: change.previewUrl, hasArtwork: !change.removed };
      return { ...current, awaitingAudio: false, audioUrl: change.previewUrl ?? current.audioUrl, durationSeconds: change.durationSeconds ?? current.durationSeconds };
    });
    void onUpdated();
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

  if (error && !details) return <div className="ui-alert" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Track details could not be loaded</strong><p>{error}</p></div></div>;
  if (!details || !fields) return <p className="admin-inline-loading" aria-live="polite"><LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> Loading complete track details…</p>;

  const artistOptions = [
    { value: "", label: "Choose an artist", disabled: true },
    ...(fields.primaryArtistId && !artists.some((artist) => artist._id === fields.primaryArtistId) ? [{ value: fields.primaryArtistId, label: selectedArtistLabel || details.primaryArtistName, description: statusLabels[details.primaryArtistStatus] ?? details.primaryArtistStatus }] : []),
    ...artists.map((artist) => ({ value: artist._id, label: artist.name ?? artist.title ?? "Unnamed artist", description: statusLabels[artist.status] ?? artist.status })),
  ];
  const albumOptions = [
    { value: "", label: "No album" },
    ...(fields.albumId && !albums.some((album) => album._id === fields.albumId) ? [{ value: fields.albumId, label: details.albumTitle, description: statusLabels[details.albumStatus] ?? details.albumStatus }] : []),
    ...albums.map((album) => ({ value: album._id, label: album.title ?? album.name ?? "Untitled album", description: statusLabels[album.status] ?? album.status })),
  ];
  const takenDown = fields.status === "TAKEN_DOWN";

  return (
    <div className="admin-track-editor">
      <div className="admin-track-preview">
        <span className="admin-review-art" aria-hidden="true">{details.artworkUrl ? <Image src={details.artworkUrl} alt="" width={64} height={64} unoptimized /> : <Headphones size={22} />}</span>
        <div className="admin-track-preview-copy">
          <span>Current recording · {formatDuration(details.durationSeconds)}</span>
          {details.awaitingAudio && !details.audioUrl
            ? <p className="ui-hint">No recording yet — this track came from the starter catalog. Upload the audio with “Replace audio”, set the reciter as the artist, then publish.</p>
            : details.audioUrl
            ? <audio ref={audioRef} controls preload="metadata" crossOrigin="anonymous" src={details.audioUrl}>Your browser does not support audio playback.</audio>
            : <p className="ui-hint">The private audio preview is unavailable right now (storage could not be reached). You can still edit every detail.</p>}
        </div>
        <div className="admin-track-flags">
          <span className="ui-badge" data-tone={details.offlineAllowed ? "success" : undefined}>{details.offlineAllowed ? "Offline listening allowed" : "Streaming only"}</span>
          <span className="ui-badge" data-tone={details.rightsDeclaration ? "success" : "danger"}><ShieldCheck size={12} aria-hidden="true" />{details.rightsDeclaration ? "Rights declared" : "No rights declaration"}</span>
        </div>
      </div>

      {takenDown ? null : <MediaManager subject="tracks" id={trackId} title={fields.title} artworkUrl={details.artworkUrl} hasArtwork={details.hasArtwork ?? Boolean(details.artworkUrl)} onChanged={onMediaChanged} disabled={saving} />}

      <form className="admin-form-grid" onSubmit={(event) => void save(event)}>
        <div className="ui-field admin-form-wide"><label className="ui-label" htmlFor={`edit-track-slug-${trackId}`}>Public URL slug</label><input className="ui-input" id={`edit-track-slug-${trackId}`} required maxLength={200} value={fields.slug} dir="ltr" onChange={(event) => update("slug", event.currentTarget.value)} aria-describedby={`slug-help-${trackId}`} /><small id={`slug-help-${trackId}`} className="ui-hint">Letters (including Arabic/Urdu), numbers and hyphens. Changing this breaks old shared URLs; editing the title alone keeps the URL unchanged.</small><small className="ui-hint" dir="ltr">/tracks/{encodeURIComponent(fields.slug)}</small></div>
        <div className="ui-field"><label className="ui-label" htmlFor={`edit-track-title-${trackId}`}>Nasheed title</label><input className="ui-input" id={`edit-track-title-${trackId}`} required maxLength={180} value={fields.title} onChange={(event) => update("title", event.currentTarget.value)} /></div>
        <div className="ui-field"><label className="ui-label" id={`edit-track-status-label-${trackId}`}>Visibility</label><SelectField aria-labelledby={`edit-track-status-label-${trackId}`} value={fields.status} disabled={saving || takenDown} onValueChange={(value) => update("status", value as TrackStatus)} options={[...(["DRAFT", "PUBLISHED", "HIDDEN"] as const).map((status) => ({ value: status, label: statusLabels[status] })), ...(takenDown ? [{ value: "TAKEN_DOWN", label: "Taken down" }] : [])]} /></div>
        <div className="ui-field">
          <label className="ui-label" htmlFor={`edit-track-artist-search-${trackId}`}>Primary artist</label>
          <span className="ui-input-icon"><Search size={16} aria-hidden="true" /><input className="ui-input" id={`edit-track-artist-search-${trackId}`} type="search" maxLength={120} value={artistSearch} placeholder="Search the artist catalog" onChange={(event) => setArtistSearch(event.currentTarget.value)} /></span>
          <SelectField aria-label="Primary artist" value={fields.primaryArtistId} onValueChange={chooseArtist} required options={artistOptions} />
        </div>
        <div className="ui-field"><label className="ui-label" id={`edit-track-album-label-${trackId}`}>Album <small>Albums by the chosen artist</small></label><SelectField aria-labelledby={`edit-track-album-label-${trackId}`} value={fields.albumId} onValueChange={(value) => update("albumId", value)} disabled={!fields.primaryArtistId} options={albumOptions} /></div>
        <div className="ui-field"><label className="ui-label" id={`edit-track-language-label-${trackId}`}>Language</label><SelectField aria-labelledby={`edit-track-language-label-${trackId}`} value={fields.language} onValueChange={(value) => update("language", value)} options={catalogLanguages} /></div>
        <div className="ui-field"><label className="ui-label" htmlFor={`edit-track-release-${trackId}`}>Release date</label><input className="ui-input" id={`edit-track-release-${trackId}`} type="date" value={fields.releaseDate} onChange={(event) => update("releaseDate", event.currentTarget.value)} /></div>
        <div className="ui-field admin-form-wide"><label className="ui-label" htmlFor={`edit-track-transliteration-${trackId}`}>Transliteration <small>Optional</small></label><input className="ui-input" id={`edit-track-transliteration-${trackId}`} maxLength={300} value={fields.transliteration} onChange={(event) => update("transliteration", event.currentTarget.value)} /></div>
        <div className="ui-field"><label className="ui-label" htmlFor={`edit-track-description-${trackId}`}>Description</label><textarea className="ui-textarea" id={`edit-track-description-${trackId}`} rows={5} maxLength={4_000} value={fields.description} onChange={(event) => update("description", event.currentTarget.value)} /></div>
        <div className="ui-field"><label className="ui-label" htmlFor={`edit-track-credits-${trackId}`}>Credits</label><textarea className="ui-textarea" id={`edit-track-credits-${trackId}`} rows={5} maxLength={2_000} value={fields.credits} onChange={(event) => update("credits", event.currentTarget.value)} /></div>
        <div className="ui-field">
          <div className="admin-field-head"><label className="ui-label" htmlFor={`edit-track-lyrics-${trackId}`}><span>Lyrics</span></label><div className="admin-field-tools">
            <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={saving || generating} onClick={() => void generateLyrics()}>{generating ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <ContextIcon size={14} aria-hidden="true" />} Auto-generate</button>
            <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={saving} onClick={() => insertTimestamp("lyrics")}><Stamp size={14} aria-hidden="true" /> Stamp time</button>
            {fields.lyrics ? <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={() => update("lyrics", "")}><X size={14} aria-hidden="true" /> Clear</button> : null}
          </div></div>
          <textarea className="ui-textarea admin-lyrics-editor" ref={lyricsRef} dir="ltr" id={`edit-track-lyrics-${trackId}`} rows={9} maxLength={20_000} value={fields.lyrics} onChange={(event) => update("lyrics", event.currentTarget.value)} />
        </div>
        <div className="ui-field">
          <div className="admin-field-head"><label className="ui-label" htmlFor={`edit-track-translation-${trackId}`}><span>Translation</span></label><div className="admin-field-tools">
            <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={saving} onClick={() => insertTimestamp("translation")}><Stamp size={14} aria-hidden="true" /> Stamp time</button>
            {fields.translation ? <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" onClick={() => update("translation", "")}><X size={14} aria-hidden="true" /> Clear</button> : null}
          </div></div>
          <textarea className="ui-textarea admin-lyrics-editor" ref={translationRef} dir="ltr" id={`edit-track-translation-${trackId}`} rows={9} maxLength={20_000} value={fields.translation} onChange={(event) => update("translation", event.currentTarget.value)} />
        </div>
        <div className="ui-field"><span className="ui-label" id={`edit-track-recording-type-label-${trackId}`}>{t.search.recordingType}</span><RecordingTypeSelect labelledBy={`edit-track-recording-type-label-${trackId}`} value={fields.recordingType} onChange={(recordingType) => update("recordingType", recordingType)} disabled={saving} /></div>
        <div className="ui-field"><label className="ui-label" id={`edit-track-instrumentation-label-${trackId}`}>Performance</label><InstrumentationSelect labelledBy={`edit-track-instrumentation-label-${trackId}`} value={fields.instrumentation} onChange={(value) => update("instrumentation", value)} disabled={saving} /></div>
        <div className="ui-field"><span className="ui-label" id={`edit-track-moods-label-${trackId}`}>Mood &amp; occasion <small>Up to 4</small></span><MoodPicker labelledBy={`edit-track-moods-label-${trackId}`} value={fields.moods} onChange={(moods) => update("moods", moods)} disabled={saving} /></div>
        <div className="ui-field"><label className="ui-label" id={`edit-track-translation-language-label-${trackId}`}>Translation language</label><SelectField aria-labelledby={`edit-track-translation-language-label-${trackId}`} value={fields.translationLanguage} onValueChange={(value) => update("translationLanguage", value)} options={translationLanguages} /></div>
        <label className="ui-checkbox admin-form-wide">
          <Checkbox  checked={fields.offlineAllowed} disabled={saving || takenDown} onCheckedChange={(checked) => update("offlineAllowed", checked)} />
          <span><strong>Allow offline listening</strong><br />Signed-in listeners can save this recording on their device. Only enable it when the rights holder permits offline copies.</span>
        </label>
        <label className="ui-checkbox admin-form-wide">
          <Checkbox  checked={fields.downloadAllowed} disabled={saving || takenDown} onCheckedChange={(checked) => update("downloadAllowed", checked)} />
          <span><strong>Allow file downloads</strong><br />Signed-in listeners can download the audio file to their device. Only enable it when the rights holder permits copies.</span>
        </label>
        <p className="ui-hint admin-lyrics-hint">Keep existing <code>[mm:ss.mmm]</code> line and <code>&lt;mm:ss.mmm&gt;</code> word stamps, or select a line and stamp the preview’s current position.</p>
        {takenDown ? <div className="ui-alert admin-form-wide" data-tone="warning"><Info size={17} aria-hidden="true" /><div><strong>Taken down after a rights report</strong><p>Visibility can only change through the copyright review queue.</p></div></div> : null}
        {error ? <div className="ui-alert admin-form-wide" data-tone="danger" role="alert"><CircleAlert size={17} aria-hidden="true" /><div><strong>Could not save</strong><p>{error}</p></div></div> : null}
        <div className="admin-form-footer admin-form-wide">
          <p className="ui-hint">Clear any field to remove it. Every change is recorded in the audit log.</p>
          <button className="ui-btn" type="submit" disabled={saving}>{saving ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />} Save track</button>
        </div>
      </form>
    </div>
  );
}

function formatDuration(duration: number) {
  return `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`;
}
