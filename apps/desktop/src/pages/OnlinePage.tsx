import { catalogDemoTracks, isCatalogDemo } from "../lib/catalogDemo";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Download,
  Heart,
  Link2,
  ListMusic,
  ListPlus,
  Play,
  Plus,
  Search,
  Info,
  X,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { Select } from "../components/ui/select";
import { Switch } from "../components/ui/switch";
import type { Track } from "../types";
import { TrackCard } from "../components/Media";
import { Artwork } from "../components/Artwork";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  absoluteUrl,
  addTrackToServerPlaylist,
  apiTrackToTrack,
  ApiError,
  createServerPlaylist,
  getAutoplay,
  getNewReleases,
  getPublicPlaylist,
  getTrackDetail,
  getTrending,
  listPublicPlaylists,
  listServerPlaylists,
  notify,
  searchCatalog,
  type ApiTrack,
  type ServerPlaylistSummary,
  type TrackDetail,
} from "../services/api";
import { downloadTrackToDevice } from "../services/downloads";
import { isNativeDesktop } from "../services/adapters";
import { formatTime } from "../lib/format";

const LANGUAGES = ["Arabic", "Bengali", "English", "Malay", "Turkish", "Urdu", "Other"];
const INSTRUMENTS: Record<string, string> = {
  VOCALS_ONLY: "Vocals only",
  DAFF: "With daff",
  INSTRUMENTS: "With instruments",
};
const STATIONS: { mood: string; label: string; description: string; colors: [string, string]; occasion?: boolean }[] = [
  { mood: "CALM", label: "Calm", description: "Gentle voices for a quieter heart.", colors: ["#7c8ce0", "#9fd8cf"] },
  { mood: "SLEEP", label: "Sleep", description: "Soft, slow nasheeds to wind down the day.", colors: ["#3b3f78", "#7a6bb8"] },
  { mood: "FOCUS", label: "Focus", description: "Steady recordings for study, work and reflection.", colors: ["#2f7c8f", "#86c7a8"] },
  { mood: "KIDS", label: "Kids", description: "Bright, simple nasheeds for young listeners.", colors: ["#f2a65a", "#f27a8a"] },
  { mood: "RAMADAN", label: "Ramadan", description: "Nasheeds for the blessed month — suhoor, iftar and the last ten nights.", colors: ["#2e3a6e", "#c9a45c"], occasion: true },
  { mood: "EID", label: "Eid", description: "Joyful nasheeds for Eid al-Fitr and Eid al-Adha.", colors: ["#3f8f6b", "#e7c76a"], occasion: true },
];

function playTracks(list: Track[], startId?: string) {
  if (!list.length) return;
  const state = usePlayer.getState();
  state.addOnlineTracks(list);
  state.play(startId ?? list[0]!.id, list.map((t) => t.id));
}
function playNextTrack(track: Track) {
  const state = usePlayer.getState();
  state.addOnlineTracks([track]);
  usePlayer.setState((s) => {
    const q = s.queue.filter((id) => id !== track.id);
    const i = q.indexOf(s.currentId);
    q.splice(i + 1, 0, track.id);
    return { queue: q };
  });
  notify(`“${track.title}” will play next.`);
}

type Mode = "browse" | "trending" | "new" | "playlists";

export function OnlinePage() {
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const [mode, setMode] = useState<Mode>("browse");
  const [detailSlug, setDetailSlug] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [lyricsSearch, setLyricsSearch] = useState(false);
  const [language, setLanguage] = useState("");
  const [recordingType, setRecordingType] = useState("");
  const [instrumentation, setInstrumentation] = useState("");
  const [mood, setMood] = useState("");
  const [sort, setSort] = useState<"recent" | "title">("recent");
  const [artistFilter, setArtistFilter] = useState("");
  const [albumFilter, setAlbumFilter] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<Track[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewCatalog, setPreviewCatalog] = useState(false);
  const [liveCatalogError, setLiveCatalogError] = useState("");
  const browseRequest = useRef(0);

  useEffect(() => {
    const catalogSearch = (event: Event) => {
      const q = (event as CustomEvent<string>).detail;
      if (q) {
        setQuery(q);
        setSubmittedQuery(q);
        setPage(1);
        setMode("browse");
      }
    };
    window.addEventListener("nl-catalog-search", catalogSearch);
    return () => window.removeEventListener("nl-catalog-search", catalogSearch);
  }, []);

  // Instant search as you type: debounce server query while client-side filter
  // refines visible cards on every keystroke without requiring Enter/Search.
  useEffect(() => {
    const next = query.trim();
    if (next === submittedQuery) return;
    const timer = window.setTimeout(() => {
      setSubmittedQuery(next);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query, submittedQuery]);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q === submittedQuery.toLowerCase()) return items;
    const terms = q.split(/\s+/).filter(Boolean);
    const filtered = items.filter((t) => {
      const hay = `${t.title} ${t.reciter} ${t.album} ${t.genre} ${t.mood}`.toLowerCase();
      return terms.every((term) => hay.includes(term));
    });
    return filtered.length > 0 ? filtered : items;
  }, [items, query, submittedQuery]);

  useEffect(() => {
    const open = (event: Event) => {
      const slug = (event as CustomEvent<string>).detail;
      if (slug) setDetailSlug(slug);
    };
    window.addEventListener("nl-open-track", open);
    return () => window.removeEventListener("nl-open-track", open);
  }, []);

  const loadBrowse = useCallback(async () => {
    const request = ++browseRequest.current;
    setLoading(true);
    setError("");
    if (previewCatalog) {
      const terms = submittedQuery.toLowerCase().split(/\s+/).filter(Boolean);
      let examples = catalogDemoTracks().filter((sample) => {
        const words = lyricsSearch ? sample.lyrics?.lines?.map((line) => line.text).join(" ") ?? "" : `${sample.title} ${sample.primaryArtist.name} ${sample.album?.title ?? ""}`;
        return terms.every((term) => words.toLowerCase().includes(term)) &&
          (!language || sample.language === language) && (!mood || sample.moods?.includes(mood)) &&
          (!recordingType || sample.recordingType === recordingType) && (!instrumentation || sample.instrumentation === instrumentation) &&
          (!artistFilter || sample.primaryArtist.name === artistFilter) && (!albumFilter || sample.album?.title === albumFilter);
      });
      if (sort === "title") examples = [...examples].sort((a, b) => a.title.localeCompare(b.title));
      const tracks = examples.map(apiTrackToTrack);
      usePlayer.getState().addOnlineTracks(tracks);
      setItems(tracks); setTotal(tracks.length); setTotalPages(1); setLoading(false);
      return;
    }
    try {
      const result = await searchCatalog({
        q: lyricsSearch ? undefined : submittedQuery || undefined,
        lyrics: lyricsSearch ? submittedQuery || undefined : undefined,
        artist: artistFilter || undefined,
        album: albumFilter || undefined,
        language: language || undefined,
        recordingType: recordingType || undefined,
        instrumentation: instrumentation || undefined,
        mood: mood || undefined,
        sort,
        page,
        limit: 24,
      });
      if (request !== browseRequest.current) return;
      const tracks = result.items.map(apiTrackToTrack);
      setLiveCatalogError("");
      usePlayer.getState().addOnlineTracks(tracks);
      setItems(tracks);
      setTotal(result.total);
      setTotalPages(Math.max(1, result.pages));
    } catch (err) {
      if (request !== browseRequest.current) return;
      setLiveCatalogError(err instanceof Error ? err.message : "The catalog could not be loaded.");
      setItems([]);
      setPreviewCatalog(true);
    } finally {
      if (request === browseRequest.current) setLoading(false);
    }
  }, [submittedQuery, lyricsSearch, artistFilter, albumFilter, language, recordingType, instrumentation, mood, sort, page, previewCatalog]);

  useEffect(() => {
    if (mode === "browse") void loadBrowse();
  }, [mode, loadBrowse]);

  const resetPage = (apply: () => void) => {
    apply();
    setPage(1);
  };

  if (detailSlug) {
    return (
      <TrackDetailView
        slug={detailSlug}
        onBack={() => setDetailSlug(null)}
        onArtist={(name) => {
          setDetailSlug(null);
          setMode("browse");
          setArtistFilter(name);
          setAlbumFilter("");
          setPage(1);
        }}
        onAlbum={(title) => {
          setDetailSlug(null);
          setMode("browse");
          setAlbumFilter(title);
          setArtistFilter("");
          setPage(1);
        }}
        onOpenTrack={(slug) => setDetailSlug(slug)}
      />
    );
  }

  return (
    <div className="online-catalog">
      <div className="page-head">
        <div>
          <span className="eyebrow">ISLAMICLIB CATALOG</span>
          <h1>Online catalog</h1>
          <p>
            Stream nasheeds and naats from the IslamicLib catalog
            {signedInEmail ? " with your account library synced." : " — sign in to listen, save and download."}
          </p>
        </div>
        <div className="page-head-actions">
          {!previewCatalog && <button className="btn btn-ghost btn-sm" onClick={() => { ++browseRequest.current; setMode("browse"); setPage(1); setPreviewCatalog(true); }}>Preview catalog</button>}

        </div>
      </div>

      <nav className="online-tabs" aria-label="Catalog sections">
        {([
          ["browse", "Explore"],
          ["trending", "Trending"],
          ["new", "New releases"],
          ["playlists", "Public playlists"],
        ] as [Mode, string][]).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} disabled={previewCatalog && id !== "browse"} title={previewCatalog && id !== "browse" ? "Return to the live catalog to open this section" : undefined} className={`online-tab ${mode === id ? "active" : ""}`} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </nav>

      {previewCatalog && <div className="catalog-preview-notice" role="status">
        <div><strong>Sample catalog preview</strong><p>{liveCatalogError ? "The live catalog could not be loaded. " : ""}These are fictional recordings; all use the same generated test tone and sample lyrics. Preview is limited to Explore.</p>
          {liveCatalogError && <details><summary>Connection details</summary><p>{liveCatalogError}</p></details>}</div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPage(1); setPreviewCatalog(false); }}>Try live catalog</button>
      </div>}

      {mode === "browse" && (
        <>
          <section className="catalog-discovery" aria-label="Search and filter recordings">
          <form
            className="online-search"
            onSubmit={(e) => {
              e.preventDefault();
              resetPage(() => setSubmittedQuery(query.trim()));
            }}
          >
            <Search size={16} />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search recordings, artists, or albums"
              aria-label="Search the online catalog"
              className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
            {query && (
              <button
                type="button"
                className="instant-search-clear"
                onClick={() => {
                  setQuery("");
                  setSubmittedQuery("");
                  setPage(1);
                }}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
            <span className="online-lyrics-toggle">
              <Switch checked={lyricsSearch} onCheckedChange={(v) => resetPage(() => setLyricsSearch(v))} aria-label="Search inside lyrics" />
              Search lyrics
            </span>
          </form>

          <div className="filter-row">
            <Select ariaLabel="Language" value={language || "all"} onValueChange={(v) => resetPage(() => setLanguage(v === "all" ? "" : v))} options={[{ value: "all", label: "All languages" }, ...LANGUAGES.map((l) => ({ value: l, label: l }))]} />
            <Select ariaLabel="Recording type" value={recordingType || "all"} onValueChange={(v) => resetPage(() => setRecordingType(v === "all" ? "" : v))} options={[{ value: "all", label: "Nasheed & naat" }, { value: "NASHEED", label: "Nasheed" }, { value: "NAAT", label: "Naat" }]} />
            <Select ariaLabel="Instrumentation" value={instrumentation || "any"} onValueChange={(v) => resetPage(() => setInstrumentation(v === "any" ? "" : v))} options={[{ value: "any", label: "Any performance" }, ...Object.entries(INSTRUMENTS).map(([value, label]) => ({ value, label }))]} />
            <Select ariaLabel="Sort" value={sort} onValueChange={(v) => resetPage(() => setSort(v as "recent" | "title"))} options={[{ value: "recent", label: "Newest first" }, { value: "title", label: "Title A–Z" }]} />
            {artistFilter && (
              <button className="filter-chip" onClick={() => resetPage(() => setArtistFilter(""))}>
                Artist: {artistFilter} <X size={13} />
              </button>
            )}
            {albumFilter && (
              <button className="filter-chip" onClick={() => resetPage(() => setAlbumFilter(""))}>
                Album: {albumFilter} <X size={13} />
              </button>
            )}
          </div>

          </section>
          <section className="catalog-stations" aria-labelledby="catalog-stations-title">
            <div className="catalog-section-head">
              <div><h2 id="catalog-stations-title">Explore by mood</h2></div>
              {mood && <button type="button" className="btn btn-ghost btn-sm" onClick={() => resetPage(() => setMood(""))}>Clear selection <X size={14} /></button>}
            </div>
          <div className="station-row">
            {STATIONS.map((station) => (
              <button
                key={station.mood}
                className={`station-card ${mood === station.mood ? "active" : ""}`}
                style={{ background: `linear-gradient(135deg, rgba(10, 15, 25, .58), rgba(10, 15, 25, .55)), linear-gradient(135deg, ${station.colors[0]}, ${station.colors[1]})` }}
                aria-pressed={mood === station.mood}
                onClick={() => resetPage(() => setMood(mood === station.mood ? "" : station.mood))}
                title={station.description}
              >
                <span>{station.label}</span>
                <small>{station.occasion ? "Collection" : "Station"}</small>
              </button>
            ))}
          </div>
          </section>

          {loading ? (
            <div className="loading-grid" role="status" aria-label="Loading catalog" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton-card" />)}</div>
          ) : error ? (
            <div className="empty-state catalog-message" role="alert">
              <span className="catalog-message-icon" aria-hidden="true"><Info size={22} /></span>
              <h2>Catalog unavailable</h2>
              <p>We couldn’t load recordings right now. Please try again.</p>
              <button className="btn btn-ghost btn-sm" onClick={() => void loadBrowse()}>Retry</button>
              <details><summary>Technical details</summary><p>{error}</p></details>
            </div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <Disc3 size={26} />
              <h2>No recordings match</h2>
              <p>Try a different search or clear the filters.</p>
              <Button variant="ghost" onClick={() => { setQuery(""); setSubmittedQuery(""); setLanguage(""); setRecordingType(""); setInstrumentation(""); setMood(""); setArtistFilter(""); setAlbumFilter(""); setLyricsSearch(false); setPage(1); }}>
                Clear filters
              </Button>
            </div>
          ) : (
            <>
              <div className="catalog-results-head">
                <div><span className="eyebrow">{previewCatalog ? "SAMPLE RECORDINGS" : "CATALOG"}</span><h2>Recordings</h2>
              <p className="online-count">
                {visibleItems.length !== items.length
                  ? `${visibleItems.length} of ${total}`
                  : total}{" "}
                recording{total === 1 ? "" : "s"}
                {mood ? ` · ${STATIONS.find((s) => s.mood === mood)?.label} ${STATIONS.find((s) => s.mood === mood)?.occasion ? "collection" : "station"}` : ""}
              </p></div>
                <button className="btn btn-ghost btn-sm" onClick={() => playTracks(visibleItems)}><Play size={14} fill="currentColor" /> Play all</button>
              </div>
              <div className="card-grid">
                {visibleItems.map((track) => (
                  <TrackCard key={track.id} track={track} order={visibleItems.map((x) => x.id)} allowRemoveFromLibrary={false} onOpenDetails={() => setDetailSlug(track.slug!)} />
                ))}
              </div>
              {totalPages > 1 && (
                <div className="pagination">
                  <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /> Previous</Button>
                  <span>Page {page} of {totalPages}</span>
                  <Button variant="ghost" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next <ChevronRight size={15} /></Button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {mode === "trending" && <TrendingSection onOpen={(slug) => setDetailSlug(slug)} />}
      {mode === "new" && (
        <NewReleasesSection
          onAlbum={(title) => {
            setMode("browse");
            setAlbumFilter(title);
            setArtistFilter("");
            setPage(1);
          }}
        />
      )}
      {mode === "playlists" && <PublicPlaylistsSection onOpenTrack={(slug) => setDetailSlug(slug)} />}
    </div>
  );
}

function TrendingSection({ onOpen }: { onOpen: (slug: string) => void }) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { items } = await getTrending(50);
        const mapped = items.map(apiTrackToTrack);
        usePlayer.getState().addOnlineTracks(mapped);
        if (!cancelled) setTracks(mapped);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Trending could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  if (loading) return <div className="loading-grid" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton-card" />)}</div>;
  if (error) return <div className="empty-state"><h2>Trending unavailable</h2><p>{error}</p></div>;
  if (!tracks.length) return <div className="empty-state"><h2>Nothing trending yet</h2><p>Listening activity will shape this chart soon.</p></div>;
  return (
    <>
      <p className="online-count">Most played in the last 30 days</p>
      <div className="card-grid">
        {tracks.map((track) => (
          <TrackCard key={track.id} track={track} order={tracks.map((x) => x.id)} allowRemoveFromLibrary={false} onOpenDetails={() => onOpen(track.slug!)} />
        ))}
      </div>
    </>
  );
}

function NewReleasesSection({ onAlbum }: { onAlbum: (title: string) => void }) {
  const [albums, setAlbums] = useState<{ id: string; title: string; slug: string; releaseDate: string; trackCount: number; artist: { name: string; slug: string } }[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const result = await getNewReleases(page, 24);
        if (!cancelled) {
          setAlbums(result.items);
          setPages(Math.max(1, result.pages));
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "New releases could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [page]);
  if (loading) return <div className="loading-grid" aria-busy="true">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton-card" />)}</div>;
  if (error) return <div className="empty-state"><h2>New releases unavailable</h2><p>{error}</p></div>;
  if (!albums.length) return <div className="empty-state"><h2>No dated releases yet</h2><p>Albums with release dates will appear here.</p></div>;
  return (
    <>
      <div className="card-grid">
        {albums.map((album) => (
          <button key={album.id} className="card-tile album-tile" onClick={() => onAlbum(album.title)}>
            <div className="card-art">
              <div className="art art-indigo art-normal"><span className="art-ring" /><span className="art-mark">{album.title.trim().slice(0, 1)}</span></div>
            </div>
            <div className="card-body">
              <div className="card-title">{album.title}</div>
              <div className="card-sub">{album.artist.name} · {album.trackCount} track{album.trackCount === 1 ? "" : "s"}</div>
              <div className="card-sub">{new Date(album.releaseDate).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" })}</div>
            </div>
          </button>
        ))}
      </div>
      {pages > 1 && (
        <div className="pagination">
          <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /> Previous</Button>
          <span>Page {page} of {pages}</span>
          <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <ChevronRight size={15} /></Button>
        </div>
      )}
    </>
  );
}

function PublicPlaylistsSection({ onOpenTrack }: { onOpenTrack: (slug: string) => void }) {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [items, setItems] = useState<{ id: string; title: string; description?: string; trackCount?: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [openTracks, setOpenTracks] = useState<Track[]>([]);
  const [openTitle, setOpenTitle] = useState("");
  const [openFilter, setOpenFilter] = useState("");

  useEffect(() => {
    const next = query.trim();
    if (next === submitted) return;
    const timer = window.setTimeout(() => setSubmitted(next), 180);
    return () => window.clearTimeout(timer);
  }, [query, submitted]);

  const visiblePlaylists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    const filtered = items.filter((p) =>
      `${p.title} ${p.description ?? ""}`.toLowerCase().includes(q),
    );
    return filtered.length > 0 ? filtered : items;
  }, [items, query]);

  const visibleOpenTracks = useMemo(() => {
    const q = openFilter.trim().toLowerCase();
    if (!q) return openTracks;
    return openTracks.filter((t) =>
      `${t.title} ${t.reciter} ${t.album}`.toLowerCase().includes(q),
    );
  }, [openTracks, openFilter]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const result = await listPublicPlaylists(1, 24, submitted || undefined);
        if (!cancelled) setItems(result.items);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Playlists could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [submitted]);

  const open = async (id: string) => {
    try {
      const { playlist } = await getPublicPlaylist(id);
      const tracks = (playlist.tracks ?? []).map((entry) => apiTrackToTrack(entry.track));
      usePlayer.getState().addOnlineTracks(tracks);
      setOpenTracks(tracks);
      setOpenTitle(playlist.title);
      setOpenId(id);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Playlist could not be opened.");
    }
  };

  if (openId) {
    return (
      <>
        <Button variant="ghost" size="sm" onClick={() => { setOpenId(null); setOpenFilter(""); }}><ArrowLeft size={15} /> All public playlists</Button>
        <div className="page-head" style={{ marginTop: 12 }}>
          <div>
            <span className="eyebrow">PUBLIC PLAYLIST</span>
            <h1>{openTitle}</h1>
            <p>{openTracks.length} recordings</p>
          </div>
          <div className="page-head-actions">
            <Button onClick={() => playTracks(openTracks)}><Play size={15} fill="currentColor" /> Play all</Button>
          </div>
        </div>
        {openTracks.length > 0 && (
          <form className="online-search" onSubmit={(e) => e.preventDefault()} style={{ marginBottom: 14 }}>
            <Search size={16} />
            <Input
              value={openFilter}
              onChange={(e) => setOpenFilter(e.target.value)}
              placeholder={`Search recordings inside “${openTitle}”…`}
              aria-label="Filter playlist recordings"
              className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
            {openFilter && (
              <button type="button" className="instant-search-clear" onClick={() => setOpenFilter("")} aria-label="Clear filter">
                <X size={14} />
              </button>
            )}
          </form>
        )}
        <div className="online-track-list">
          {visibleOpenTracks.map((track) => (
            <div key={track.id} className="online-track-row">
              <button className="online-track-main" onClick={() => onOpenTrack(track.slug!)} title={`Open ${track.title}`}>
                <Artwork track={track} size="small" />
                <span><b>{track.title}</b><small>{track.reciter} · {formatTime(track.duration)}</small></span>
              </button>
              <Button variant="ghost" size="sm" onClick={() => playTracks(openTracks, track.id)}><Play size={14} /> Play</Button>
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <form className="online-search" onSubmit={(e) => { e.preventDefault(); setSubmitted(query.trim()); }}>
        <Search size={16} />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search public playlists… (filters as you type)" aria-label="Search public playlists" className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" />
        {query && (
          <button type="button" className="instant-search-clear" onClick={() => { setQuery(""); setSubmitted(""); }} aria-label="Clear search">
            <X size={14} />
          </button>
        )}
      </form>
      {loading ? (
        <div className="loading-grid" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton-card" />)}</div>
      ) : error ? (
        <div className="empty-state"><h2>Playlists unavailable</h2><p>{error}</p></div>
      ) : visiblePlaylists.length === 0 ? (
        <div className="empty-state"><ListMusic size={26} /><h2>No public playlists</h2><p>Public playlists shared by listeners will appear here.</p></div>
      ) : (
        <div className="card-grid">
          {visiblePlaylists.map((playlist) => (
            <button key={playlist.id} className="card-tile album-tile" onClick={() => void open(playlist.id)}>
              <div className="card-body">
                <div className="card-title"><ListMusic size={16} /> {playlist.title}</div>
                <div className="card-sub">{playlist.description || "No description"}</div>
                <div className="card-sub">{playlist.trackCount ?? "—"} tracks</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function TrackDetailView({
  slug,
  onBack,
  onArtist,
  onAlbum,
  onOpenTrack,
}: {
  slug: string;
  onBack: () => void;
  onArtist: (name: string) => void;
  onAlbum: (title: string) => void;
  onOpenTrack: (slug: string) => void;
}) {
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const currentId = usePlayer((s) => s.currentId);
  const elapsed = usePlayer((s) => s.elapsed);
  const favorites = usePlayer((s) => s.favorites);
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const [detail, setDetail] = useState<TrackDetail | null>(null);
  const [error, setError] = useState("");
  const [related, setRelated] = useState<Track[]>([]);
  const [serverPlaylists, setServerPlaylists] = useState<ServerPlaylistSummary[]>([]);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState("");
  const lyricsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getTrackDetail(slug);
        if (cancelled) return;
        setDetail(result);
        const track = apiTrackToTrack(result as ApiTrack);
        usePlayer.getState().addOnlineTracks([track]);
        if (result.id && !isCatalogDemo(slug)) {
          try {
            const auto = await getAutoplay(result.id, [result.id]);
            if (!cancelled) setRelated(auto.items.map(apiTrackToTrack));
          } catch { /* recommendations are optional */ }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError && err.status === 404 ? "This recording is not published (any more)." : err instanceof Error ? err.message : "Details could not be loaded.");
      }
    })();
    return () => { cancelled = true; };
  }, [slug]);

  useEffect(() => {
    if (!signedInEmail || isCatalogDemo(slug)) return;
    let cancelled = false;
    listServerPlaylists(1, 50)
      .then((r) => { if (!cancelled) setServerPlaylists(r.items); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [signedInEmail, slug]);

  const track = detail ? apiTrackToTrack(detail as ApiTrack) : null;
  const lines = detail?.lyrics?.lines ?? [];
  const isCurrent = Boolean(track && currentId === track.id);
  const activeLine = useMemo(() => {
    if (!isCurrent || !lines.length) return -1;
    const ms = elapsed * 1000;
    let active = -1;
    lines.forEach((line, i) => { if (line.startMs <= ms) active = i; });
    return active;
  }, [isCurrent, elapsed, lines]);

  useEffect(() => {
    if (activeLine < 0) return;
    lyricsRef.current?.querySelector(`[data-line="${activeLine}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeLine]);

  const seekTo = (ms: number) => {
    if (usePlayer.getState().currentId !== track?.id) return;
    const seconds = ms / 1000;
    if (isNativeDesktop || isCatalogDemo(track?.slug)) {
      window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: seconds }));
    }
    usePlayer.setState({ elapsed: seconds, elapsedFloat: seconds });
  };

  if (error) {
    return (
      <>
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft size={15} /> Back to catalog</Button>
        <div className="empty-state"><h2>Recording unavailable</h2><p>{error}</p></div>
      </>
    );
  }
  if (!detail || !track) {
    return <div className="loading-grid" aria-busy="true"><div className="skeleton-card" /><div className="skeleton-card" /></div>;
  }

  const favoriteNow = favorites.includes(track.id);

  return (
    <>
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft size={15} /> Back to catalog</Button>
      <div className="track-detail">
        <div className="track-detail-art"><Artwork track={track} size="large" /></div>
        <div className="track-detail-main">
          <span className="eyebrow">{isCatalogDemo(slug) ? "TEST RECORDING · GENERATED TONE" : `${detail.recordingType === "NAAT" ? "NAAT" : "NASHEED"} · ${detail.language ?? "Catalog"}`}</span>
          <h1>{detail.title}</h1>
          {detail.transliteration && <p className="track-detail-translit">{detail.transliteration}</p>}
          <p className="track-detail-artist">
            {isCatalogDemo(slug) ? <span>{detail.primaryArtist.name}</span> : <button className="linklike" onClick={() => onArtist(detail.primaryArtist.name)}>{detail.primaryArtist.name}</button>}
            {detail.album && <> · {isCatalogDemo(slug) ? <span>{detail.album.title}</span> : <button className="linklike" onClick={() => onAlbum(detail.album!.title)}>{detail.album.title}</button>}</>}
          </p>
          <div className="chip-row">
            <span className="meta-chip">{formatTime(detail.durationSeconds)}</span>
            {detail.instrumentation && <span className="meta-chip">{INSTRUMENTS[detail.instrumentation] ?? detail.instrumentation}</span>}
            {(detail.moods ?? []).map((m) => <span key={m} className="meta-chip">{STATIONS.find((s) => s.mood === m)?.label ?? m}</span>)}
            {detail.releaseDate && <span className="meta-chip">{new Date(detail.releaseDate).toLocaleDateString([], { year: "numeric", month: "short" })}</span>}
            {detail.offlineAllowed && <span className="meta-chip">Offline listening</span>}
            {detail.downloadAllowed && <span className="meta-chip">Download allowed</span>}
          </div>
          {detail.description && <p className="track-detail-desc">{detail.description}</p>}
          {detail.credits && <p className="track-detail-desc"><b>Credits:</b> {detail.credits}</p>}
          <div className="track-detail-actions">
            <Button onClick={() => playTracks([track])}><Play size={15} fill="currentColor" /> Play</Button>
            <Button variant="ghost" onClick={() => playNextTrack(track)}><ListPlus size={15} /> Play next</Button>
            <Button
              variant="ghost"
              onClick={() => usePlayer.getState().enqueue(track.id)}
            >
              <Plus size={15} /> Queue
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                toggleFavorite(track.id);
              }}
              aria-pressed={favoriteNow}
            >
              <Heart size={15} fill={favoriteNow ? "currentColor" : "none"} /> {favoriteNow ? "Saved" : "Save"}
            </Button>
            {(detail.offlineAllowed || detail.downloadAllowed) && (
              <Button variant="ghost" onClick={() => void downloadTrackToDevice(track)}>
                <Download size={15} /> Download
              </Button>
            )}
            {!isCatalogDemo(slug) && <Button
              variant="ghost"
              onClick={() => {
                const link = absoluteUrl(`/tracks/${detail.slug}`) ?? "";
                void navigator.clipboard?.writeText(link).then(() => notify("Track link copied."), () => notify("Could not copy the link."));
              }}
            >
              <Link2 size={15} /> Copy link
            </Button>}
          </div>
          {!signedInEmail && !isCatalogDemo(slug) && (
            <p className="track-detail-note">
              <Info size={13} /> Listening needs an account — sign in from the Account page (browsing and lyrics stay open).
            </p>
          )}
          {signedInEmail && !isCatalogDemo(slug) && (
            <div className="server-playlist-add">
              <span><ListMusic size={14} /> Add to your playlist:</span>
              <div className="chip-row">
                {serverPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    className="filter-chip"
                    onClick={() => {
                      void addTrackToServerPlaylist(pl.id, detail.id)
                        .then(() => notify(`Added to “${pl.title}”.`))
                        .catch((e) => notify(e instanceof Error ? e.message : "Could not add the track."));
                    }}
                  >
                    <Plus size={12} /> {pl.title}
                  </button>
                ))}
              </div>
              <form
                className="inline-create"
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = newPlaylistTitle.trim();
                  if (!title) return;
                  void createServerPlaylist(title)
                    .then(async ({ playlist }) => {
                      await addTrackToServerPlaylist(playlist.id, detail.id);
                      setServerPlaylists((prev) => [...prev, playlist]);
                      setNewPlaylistTitle("");
                      notify(`Created “${title}” and added this recording.`);
                    })
                    .catch((err) => notify(err instanceof Error ? err.message : "Could not create the playlist."));
                }}
              >
                <Input value={newPlaylistTitle} onChange={(e) => setNewPlaylistTitle(e.target.value)} placeholder="New playlist name" aria-label="New playlist name" />
                <Button type="submit" size="sm">Create & add</Button>
              </form>
            </div>
          )}
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">LYRICS</span>
            <h2>{lines.length ? "Synced lyrics" : "Lyrics"}</h2>
          </div>
          {isCurrent && <span className="online-count">Playing — tap a line to jump</span>}
        </div>
        <div className="lyrics-scroll" ref={lyricsRef}>
          {lines.length > 0 ? (
            lines.map((line, i) => (
              <button
                key={i}
                data-line={i}
                className={`lyric-line ${i === activeLine ? "active" : ""}`}
                onClick={() => seekTo(line.startMs)}
                title={isCurrent ? "Jump to this line" : undefined}
              >
                <span className="lyric-text" dir="auto">{line.text}</span>
                {line.transliteration && <span className="lyric-sub" dir="auto">{line.transliteration}</span>}
                {line.translation && <span className="lyric-sub" dir="auto">{line.translation}</span>}
              </button>
            ))
          ) : detail.lyrics?.unsyncedText ? (
            <div className="lyrics-plain">
              {detail.lyrics.unsyncedText.split("\n").filter(Boolean).map((line, i) => (
                <p key={i} dir="auto">{line}</p>
              ))}
              {detail.lyrics.unsyncedTranslation && (
                <div className="lyrics-translation-block">
                  <span className="eyebrow">TRANSLATION{detail.lyrics.translationLanguage ? ` · ${detail.lyrics.translationLanguage}` : ""}</span>
                  {detail.lyrics.unsyncedTranslation.split("\n").filter(Boolean).map((line, i) => (
                    <p key={i} dir="auto">{line}</p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="online-count">No published lyrics for this recording yet.</p>
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">KEEP LISTENING</span>
              <h2>Similar recordings</h2>
            </div>
          </div>
          <div className="card-grid">
            {related.map((t) => (
              <TrackCard key={t.id} track={t} order={related.map((x) => x.id)} allowRemoveFromLibrary={false} onOpenDetails={() => onOpenTrack(t.slug!)} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
