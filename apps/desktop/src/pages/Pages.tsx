import { HearingVolumeIcon } from "../components/HearingProtection";
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  AudioLines,
  BatteryCharging,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleUserRound,
  Clock3,
  Code2,
  Disc3,
  FileAudio,
  FolderPlus,
  Gauge,
  Globe,
  Briefcase,
  Grid2X2,
  HardDrive,
  Heart,
  Library,
  List,
  ListChecks,
  ListOrdered,
  MapPin,
  Mic2,
  Monitor,
  Moon,
  MoonStar,
  Music2,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shuffle,
  ListMusic as ContextIcon,
  Sun,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { motion } from "framer-motion";
import { isOfflineTrack, offlineTracks, resolveTrackRefs } from "../lib/library";
import { buildAlbumCollections, shuffleAlbumTracks } from "../lib/albums";
import { buildReciterCollections } from "../lib/reciters";
import { availableLibrarySort, libraryMetadataColumns, librarySortOptions, meaningfulLibraryAlbum, meaningfulLibraryReciter } from "../lib/libraryPresentation";
import type { LibrarySort } from "../lib/libraryPresentation";
import { usePlayer } from "../stores/player";
import { Modal } from "../components/ui/modal";
import type { PageId, PowerMode, Track } from "../types";
import { themes, surfaceMaterials } from "../lib/themes";
import { detectGraphicsProfile } from "../lib/graphicsRecommendation";
import { VISUALIZER_MODES, VISUALIZER_FPS } from "../lib/visualizer";
import { useMonitorRefreshRate } from "../lib/refreshRate";
import { TrackCard, TrackList } from "../components/Media";
import { Artwork } from "../components/Artwork";
import { ArtworkStack } from "../components/ArtworkStack";
import { CollectionSurface, CollectionTransition } from "../components/CollectionTransition";
import { MagneticButton } from "../components/ui/magnetic-button";
import { Button } from "../components/ui/button";
import { Switch } from "../components/ui/switch";
import { EqPanel } from "../components/EqPanel";
import { UpdateChecker } from "../components/UpdateChecker";
import { openExternal } from "../lib/openExternal";
import { Slider } from "../components/ui/slider";
import { Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { Avatar } from "../components/Avatar";
import { isNativeDesktop } from "../services/adapters";
import { prayerMethods, prayerPlaces } from "../services/worship";
import { notify } from "../services/api";
import { refreshAccountFavorites } from "../services/manual-favorites-sync";
import { DesktopSyncControl } from "../components/DesktopSyncControl";
import { formatTime, matchesSearchQuery, matchesTrackQuery } from "../lib/format";

// Route-level pages are code-split: the core home/library experience ships in
// the entry chunk, secondary pages load on demand.
const StatsPage = lazy(() => import("./StatsPage").then((m) => ({ default: m.StatsPage })));
const OnlinePage = lazy(() => import("./OnlinePage").then((m) => ({ default: m.OnlinePage })));
const QuranPage = lazy(() => import("./QuranPage").then((m) => ({ default: m.QuranPage })));
const WorshipPage = lazy(() => import("./WorshipPage").then((m) => ({ default: m.WorshipPage })));
const DownloadsPage = lazy(() => import("./DownloadsPage").then((m) => ({ default: m.DownloadsPage })));
const AccountPage = lazy(() => import("./AccountPage").then((m) => ({ default: m.AccountPage })));

const pageInfo: Record<
  PageId,
  { eyebrow: string; title: string; sub: string }
> = {
  home: {
    eyebrow: "A ROOM OF YOUR OWN",
    title: "Listening room",
    sub: "Your recordings, curated shelves, and recent listening in one calm space.",
  },
  library: {
    eyebrow: "YOUR COLLECTION",
    title: "All recordings",
    sub: "Every local and downloaded recording in your library, searchable in real time.",
  },
  albums: {
    eyebrow: "COLLECTIONS",
    title: "Albums",
    sub: "Browse the albums represented in your library.",
  },
  reciters: {
    eyebrow: "VOICES",
    title: "Reciters",
    sub: "Browse reciters and artists represented in your library.",
  },
  playlists: {
    eyebrow: "MADE BY YOU",
    title: "Playlists",
    sub: "Gather recordings around a moment and search your library to add more.",
  },
  favorites: {
    eyebrow: "KEPT CLOSE",
    title: "Favorites",
    sub: "The recordings you return to most often.",
  },
  recent: {
    eyebrow: "YOUR HISTORY",
    title: "Recently played",
    sub: "A chronological trail of recordings you have listened to.",
  },
  queue: {
    eyebrow: "UP NEXT",
    title: "Play queue",
    sub: "View, reorder, search, and remove individual recordings in your active queue.",
  },
  folders: {
    eyebrow: "ON THIS DEVICE",
    title: "Folders & files",
    sub: "Manage watched folders and individually imported audio files.",
  },
  stats: {
    eyebrow: "YOUR LISTENING",
    title: "Insights",
    sub: "A quiet record of how you listen, kept on this device.",
  },
  settings: {
    eyebrow: "MAKE IT YOURS",
    title: "Settings",
    sub: "Updates, appearance, power options, and playback preferences.",
  },
  online: {
    eyebrow: "ISLAMICLIB CATALOG",
    title: "Online catalog",
    sub: "Stream nasheeds, naats, and recitations from the IslamicLib catalog.",
  },
  quran: {
    eyebrow: "THE NOBLE QUR'AN",
    title: "Read & listen",
    sub: "All 114 surahs with translations, recitation and tafsir.",
  },
  worship: {
    eyebrow: "WORSHIP",
    title: "Prayer, dhikr & remembrance",
    sub: "Prayer times, Qibla compass, Hisn al-Muslim, du'as and guides.",
  },
  downloads: {
    eyebrow: "OFFLINE LIBRARY",
    title: "Downloads",
    sub: "Recordings saved on this device for offline listening.",
  },
  account: {
    eyebrow: "YOUR ACCOUNT",
    title: "Account",
    sub: "Sign in to sync favorites, playlists, history and reminders.",
  },
};

function Heading({
  page,
  children,
}: {
  page: PageId;
  children?: React.ReactNode;
}) {
  const d = pageInfo[page];
  return (
    <div className="page-head">
      <div>
        <span className="eyebrow">{d.eyebrow}</span>
        <h1>{d.title}</h1>
        <p>{d.sub}</p>
      </div>
      {children && <div className="page-head-actions">{children}</div>}
    </div>
  );
}

/** Shared focus-ring-free instant search bar used across pages. */
function InstantSearchBar({
  value,
  onChange,
  placeholder,
  countLabel,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  countLabel?: string;
}) {
  return (
    <div className="instant-search-bar">
      <Search size={15} className="instant-search-icon" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="instant-search-input"
      />
      {countLabel && <span className="instant-search-count">{countLabel}</span>}
      {value && (
        <button
          type="button"
          className="instant-search-clear"
          onClick={() => onChange("")}
          aria-label="Clear search"
          title="Clear search"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

function Home({ onImportFolder }: { onImportFolder: () => void }) {
  const play = usePlayer((s) => s.play),
    setPage = usePlayer((s) => s.setPage),
    setPageIntent = usePlayer((s) => s.setPageIntent),
    allAvailable = usePlayer((s) => s.tracks),
    favorites = usePlayer((s) => s.favorites),
    homeQueue = usePlayer((s) => s.queue),
    recentIds = usePlayer((s) => s.recentIds),
    playlists = usePlayer((s) => s.playlists),
    snapshots = usePlayer((s) => s.trackSnapshots),
    loading = usePlayer((s) => s.libraryLoading),
    error = usePlayer((s) => s.libraryError);

  const [roomQuery, setRoomQuery] = useState("");
  const available = useMemo(() => offlineTracks(allAvailable), [allAvailable]);
  const filteredRoom = useMemo(
    () => (roomQuery.trim() ? available.filter((t) => matchesTrackQuery(t, roomQuery)) : []),
    [available, roomQuery],
  );
  const recentTracks = useMemo(
    () => resolveTrackRefs(recentIds, allAvailable, snapshots).filter(isOfflineTrack).slice(0, 4),
    [recentIds, allAvailable, snapshots],
  );
  const favoriteTracks = useMemo(
    () => resolveTrackRefs(favorites, allAvailable, snapshots).filter(isOfflineTrack).slice(0, 4),
    [favorites, allAvailable, snapshots],
  );
  const reciterNames = useMemo(
    () => [...new Set(available.map((t) => t.reciter).filter(Boolean))].slice(0, 8),
    [available],
  );

  if (!available.length) {
    return (
      <div className="listening-room listening-room--empty">
        <Heading page="home" />
        <div className="hero-empty">
          <div className="hero-empty-copy">
            <span className="eyebrow">
              <Music2 size={13} /> YOUR MUSIC, YOUR SPACE
            </span>
            <h2>
              {loading ? (
                <>
                  Gathering your <em>recordings.</em>
                </>
              ) : (
                <>
                  A quieter place for <em>what moves you.</em>
                </>
              )}
            </h2>
            <p>
              {error ??
                (loading
                  ? "Reading audio details from your local collection."
                  : isNativeDesktop
                    ? "Bring your own recordings. They stay in their original folders, ready whenever you are."
                    : "Choose audio files to preview locally. They stay on your device and must be added again after refreshing.")}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                className="btn btn-primary"
                disabled={loading}
                onClick={onImportFolder}
                title={
                  isNativeDesktop
                    ? "Choose a local music folder"
                    : "Choose audio files for this browser session"
                }
              >
                <FolderPlus size={16} />
                {isNativeDesktop ? "Choose your music folder" : "Add audio files"}
              </button>
              <button className="btn btn-ghost" onClick={() => setPage("online")}>
                <Globe size={15} /> Explore Online Catalog
              </button>
            </div>
            <div className="hero-empty-promise">
              <span>Private by design</span>
              <span>Local files · no uploads</span>
            </div>
          </div>
          <div className="hero-empty-art">
            <Disc3 size={48} />
          </div>
        </div>
        <div className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">QUICK ACCESS</span>
              <h2>Get started</h2>
            </div>
          </div>
          <div className="card-grid">
            <button className="card-tile" onClick={() => setPage("favorites")}>
              <div className="card-body">
                <div className="card-title"><Heart size={16} /> Favorites</div>
                <div className="card-sub">The recordings you keep close</div>
              </div>
            </button>
            <button className="card-tile" onClick={() => setPage("reciters")}>
              <div className="card-body">
                <div className="card-title"><Mic2 size={16} /> Reciters</div>
                <div className="card-sub">Browse by voice</div>
              </div>
            </button>
            <button className="card-tile" onClick={() => setPage("playlists")}>
              <div className="card-body">
                <div className="card-title"><Music2 size={16} /> Playlists</div>
                <div className="card-sub">Gather recordings around a moment</div>
              </div>
            </button>
            <button className="card-tile" onClick={() => setPage("online")}>
              <div className="card-body">
                <div className="card-title"><Globe size={16} /> Online catalog</div>
                <div className="card-sub">Stream from islamiclib.vercel.app</div>
              </div>
            </button>
            <button className="card-tile" onClick={() => setPage("quran")}>
              <div className="card-body">
                <div className="card-title"><BookOpen size={16} /> Qur&apos;an</div>
                <div className="card-sub">Read, listen and memorise</div>
              </div>
            </button>
            <button className="card-tile" onClick={() => setPage("worship")}>
              <div className="card-body">
                <div className="card-title"><MoonStar size={16} /> Worship</div>
                <div className="card-sub">Prayer times, Hisn and du&apos;as</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const spotlight = recentTracks[0] ?? available[0]!;
  const otherRecent = recentTracks.filter((track) => track.id !== spotlight.id);
  const collectionPreview = available.slice(0, 5);
  const shuffleAll = () => {
    const ordered = [...available].sort(() => Math.random() - 0.5);
    if (!ordered.length) return;
    play(ordered[0]!.id, ordered.map((t) => t.id));
  };

  return (
    <div className="listening-room">
      <Heading page="home">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onImportFolder}>
            <FolderPlus size={15} /> {isNativeDesktop ? "Add folder" : "Add audio files"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPage("library")}>
            <Library size={15} /> Browse all ({available.length})
          </button>
        </div>
      </Heading>

      {/* Listening Room Quick Stats & Instant Filter Strip */}
      <div className="listening-room-strip">
        <div className="room-stat-pills">
          <button type="button" className="room-stat-pill" onClick={() => setPage("library")}>
            <Library size={14} />
            <b><AnimatedNumber value={available.length}/></b>
            <span>Recordings</span>
          </button>
          <button type="button" className="room-stat-pill" onClick={() => setPage("favorites")}>
            <Heart size={14} />
            <b><AnimatedNumber value={favorites.length}/></b>
            <span>Favorites</span>
          </button>
          <button type="button" className="room-stat-pill" onClick={() => setPage("playlists")}>
            <Music2 size={14} />
            <b><AnimatedNumber value={playlists.length}/></b>
            <span>Playlists</span>
          </button>
          <button type="button" className="room-stat-pill" onClick={() => setPage("queue")}>
            <ListOrdered size={14} />
            <b><AnimatedNumber value={homeQueue.length}/></b>
            <span>In Queue</span>
          </button>
        </div>
        <div className="room-search-wrap">
          <InstantSearchBar
            value={roomQuery}
            onChange={setRoomQuery}
            placeholder="Quick filter listening room…"
            countLabel={roomQuery.trim() ? `${filteredRoom.length} matches` : undefined}
          />
        </div>
      </div>

      {roomQuery.trim() ? (
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">INSTANT FILTER</span>
              <h2>Matching recordings ({filteredRoom.length})</h2>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoomQuery("")}>
              Clear filter
            </button>
          </div>
          {filteredRoom.length > 0 ? (
            <TrackList items={filteredRoom} />
          ) : (
            <Empty title="No matching recordings" text="Try another title, reciter, or album keyword." />
          )}
        </section>
      ) : (
        <>
          <section className="hero-now">
            <div className="hero-now-text">
              <span className="eyebrow">
                <ContextIcon size={13} /> {recentTracks.length ? "RECENTLY PLAYED" : "FROM YOUR LIBRARY"}
              </span>
              <h2 title={spotlight.title}>{spotlight.title}</h2>
              <p>{spotlight.reciter}{spotlight.album ? ` · ${spotlight.album}` : ""}</p>
              <div className="hero-now-actions">
                <MagneticButton className="btn btn-primary" onClick={() => play(spotlight.id)}>
                  <Play size={15} fill="currentColor" /> {recentTracks.length ? "Play again" : "Play recording"}
                </MagneticButton>
                <button type="button" className="btn btn-ghost" onClick={shuffleAll}>
                  <Shuffle size={15} /> Shuffle room ({available.length})
                </button>
              </div>
            </div>
            <div className="hero-now-art">
              <Artwork track={spotlight} size="large" />
            </div>
          </section>

          {otherRecent.length > 0 && (
            <section className="section">
              <div className="section-head">
                <div>
                  <span className="eyebrow">
                    <Clock3 size={12} /> JUMP BACK IN
                  </span>
                  <h2>Recently played</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setPage("recent")}
                >
                  View all ({recentIds.length}) <ArrowUpRight size={14} />
                </button>
              </div>
              <div className="card-grid">
                {otherRecent.map((t) => (
                  <TrackCard key={`recent-${t.id}`} track={t} order={recentTracks.map((x) => x.id)} />
                ))}
              </div>
            </section>
          )}

          <section className="section">
            <div className="section-head">
              <div>
                <span className="eyebrow">YOUR COLLECTION</span>
                <h2>Your recordings</h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setPage("library")}
              >
                View all ({available.length}) <ArrowUpRight size={14} />
              </button>
            </div>
            <div className="card-grid">
              {collectionPreview.map((t) => (
                <TrackCard key={t.id} track={t} order={collectionPreview.map((x) => x.id)} />
              ))}
            </div>
          </section>

          {favoriteTracks.length > 0 && (
            <section className="section">
              <div className="section-head">
                <div>
                  <span className="eyebrow">KEPT CLOSE</span>
                  <h2>Your favorites</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setPage("favorites")}
                >
                  View all ({favorites.length}) <ArrowUpRight size={14} />
                </button>
              </div>
              <div className="card-grid">
                {favoriteTracks.map((t) => (
                  <TrackCard key={`fav-${t.id}`} track={t} order={favoriteTracks.map((x) => x.id)} />
                ))}
              </div>
            </section>
          )}

          {reciterNames.length > 0 && (
            <section className="section">
              <div className="section-head">
                <div>
                  <span className="eyebrow">VOICES IN YOUR LIBRARY</span>
                  <h2>Browse by reciter</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setPage("reciters")}
                >
                  View all <ArrowUpRight size={14} />
                </button>
              </div>
              <div className="chip-row">
                {reciterNames.map((reciter) => (
                  <button
                    key={reciter}
                    type="button"
                    className="filter-chip"
                    onClick={() => {
                      setPageIntent({ kind: "reciter", value: reciter });
                      setPage("reciters");
                    }}
                  >
                    <Mic2 size={13} /> {reciter} <ChevronRight size={13} />
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="room-local-note">
            <div>
              <span className="eyebrow">LOCAL-FIRST AUDIO</span>
              <p>{isNativeDesktop ? "Your recordings stay in their original folders." : "Your selected recordings stay on this device for this browser session."}</p>
            </div>
            <div className="room-local-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => setPage("folders")}>
                Manage files <ArrowUpRight size={14} />
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setPage("settings")}>
                Settings <ArrowUpRight size={14} />
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function LibraryPage({ onImportFolder }: { onImportFolder: () => void }) {
  const [view, setView] = useState<"list" | "grid">("list");
  const [sort, setSort] = useState<LibrarySort>("title");
  const query = usePlayer((s) => s.query),
    setQuery = usePlayer((s) => s.setQuery),
    allTracks = usePlayer((s) => s.tracks),
    selection = usePlayer((s) => s.selection),
    selectAllIds = usePlayer((s) => s.selectAllIds),
    clearSelection = usePlayer((s) => s.clearSelection),
    loading = usePlayer((s) => s.libraryLoading);
  const tracks = useMemo(() => offlineTracks(allTracks), [allTracks]);
  const metadata = useMemo(() => libraryMetadataColumns(tracks), [tracks]);
  const effectiveSort = availableLibrarySort(sort, metadata);
  useEffect(() => { if (sort !== effectiveSort) setSort(effectiveSort); }, [sort, effectiveSort]);
  const items = useMemo(
    () =>
      tracks
        .filter((t) => matchesTrackQuery(t, query))
        .sort((a, b) =>
          effectiveSort === "reciter"
            ? a.reciter.localeCompare(b.reciter)
            : effectiveSort === "album"
              ? (a.album || "").localeCompare(b.album || "")
              : effectiveSort === "length"
                ? a.duration - b.duration
                : a.title.localeCompare(b.title),
        ),
    [effectiveSort, query, tracks],
  );
  const itemIds = useMemo(() => items.map((t) => t.id), [items]);
  const allSelected = itemIds.length > 0 && itemIds.every((id) => selection.includes(id));

  return (
    <div className={`library-page ${metadata.reciter ? "has-reciters" : "no-reciters"} ${metadata.album ? "has-albums" : "no-albums"} ${metadata.category ? "has-categories" : "no-categories"}`}>
      <Heading page="library">
        <div className="library-head-controls">
          <button type="button" className="btn btn-primary btn-sm" disabled={!itemIds.length}
            onClick={() => itemIds[0] && usePlayer.getState().play(itemIds[0], itemIds)}>
            <Play size={14} fill="currentColor" /> Play all
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              if (allSelected) {
                clearSelection();
              } else {
                selectAllIds(itemIds);
                if (itemIds.length) notify(`Selected all ${itemIds.length} recordings`);
              }
            }}
            title="Select all visible recordings (Ctrl+A)"
            disabled={!itemIds.length}
          >
            <ListChecks size={14} /> {allSelected ? "Deselect all" : "Select all"}
          </button>
          <button
            className="icon-btn"
            style={view === "list" ? { background: "var(--surface-2)", color: "var(--text)" } : {}}
            onClick={() => setView("list")}
            aria-label="List view"
            aria-pressed={view === "list"}
          >
            <List size={16} />
          </button>
          <button
            className="icon-btn"
            style={view === "grid" ? { background: "var(--surface-2)", color: "var(--text)" } : {}}
            onClick={() => setView("grid")}
            aria-label="Grid view"
            aria-pressed={view === "grid"}
          >
            <Grid2X2 size={16} />
          </button>
        </div>
      </Heading>
      <div className="toolbar library-toolbar">
        <InstantSearchBar
          value={query}
          onChange={setQuery}
          placeholder="Filter recordings by title, reciter, album, or category…"
          countLabel={`${items.length} of ${tracks.length}`}
        />
        <Select
          value={effectiveSort}
          onValueChange={(value) => setSort(value as LibrarySort)}
          options={librarySortOptions(metadata)}
          ariaLabel="Sort recordings"
        />
      </div>
      {!loading && tracks.length > 0 && <div className="library-results-label"><span>{query ? "SEARCH RESULTS" : "YOUR RECORDINGS"}</span><span>{items.length} {items.length === 1 ? "recording" : "recordings"}</span></div>}
      {loading ? (
        <div className="empty-state library-empty" role="status"><div className="empty-glyph"><Disc3 size={24} /></div><h2>Reading your library</h2><p>Finding recordings and artwork on your device.</p></div>
      ) : items.length === 0 ? (
        <div className="empty-state library-empty" role="status">
          <div className="empty-glyph">{query ? <Search size={24} /> : <Disc3 size={24} />}</div>
          <h2>{query ? "No recordings found" : "Your library is empty"}</h2>
          <p>{query ? "Try another title, reciter, album, or category." : isNativeDesktop ? "Add a folder or audio files to see your collection here." : "Choose audio files to listen on this device."}</p>
          {query ? <button className="btn btn-ghost btn-sm" onClick={() => setQuery("")}>Clear search</button> : <button className="btn btn-primary btn-sm" onClick={onImportFolder}><FolderPlus size={15} /> {isNativeDesktop ? "Add music folder" : "Add audio files"}</button>}
        </div>
      ) : view === "list" ? (
        <TrackList items={items} librarySort={effectiveSort} />
      ) : (
        <div className="card-grid library-grid" data-selectable-track-ids={itemIds.join(",")}>
          {items.map((t) => <TrackCard key={t.id} track={t} order={itemIds} librarySort={effectiveSort} />)}
        </div>
      )}
    </div>
  );
}

function AlbumsPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [albumQuery, setAlbumQuery] = useState("");
  const [trackQuery, setTrackQuery] = useState("");
  const [albumSort, setAlbumSort] = useState("name");
  const [trackSort, setTrackSort] = useState("original");
  const storeTracks = usePlayer((s) => s.tracks);
  const tracks = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  useEffect(() => {
    const intent = usePlayer.getState().pageIntent;
    if (intent?.kind === "album" && intent.value) setSelected(intent.value);
    if (intent) usePlayer.getState().setPageIntent(null);
  }, []);
  const albums = useMemo(() => buildAlbumCollections(tracks), [tracks]);
  const filteredAlbums = useMemo(() => albums.filter((album) => matchesSearchQuery([album.name, ...album.tracks.map((t) => `${t.title} ${t.reciter}`)], albumQuery)).sort((a, b) => albumSort === "count" ? b.tracks.length - a.tracks.length || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)), [albums, albumQuery, albumSort]);
  const album = albums.find((item) => item.name === selected);

  if (selected) {
    if (!album) return <CollectionTransition kind="album" viewKey={`detail:${selected}`}><div className="albums-page"><Heading page="albums"><button className="btn btn-ghost btn-sm" onClick={() => { setSelected(null); setTrackQuery(""); }}><ArrowLeft size={14}/> All albums</button></Heading><Empty title="No recordings in this album" text="This album no longer has recordings in your library."/></div></CollectionTransition>;
    const allItems = [...album.tracks];
    if (trackSort === "title") allItems.sort((a, b) => a.title.localeCompare(b.title));
    if (trackSort === "duration") allItems.sort((a, b) => (Number.isFinite(a.duration) && a.duration > 0 ? a.duration : Infinity) - (Number.isFinite(b.duration) && b.duration > 0 ? b.duration : Infinity));
    const items = trackQuery.trim() ? allItems.filter((t) => matchesTrackQuery(t, trackQuery)) : allItems;
    const metadata = libraryMetadataColumns(allItems);
    const order = allItems.map((t) => t.id);
    const playAlbum = () => { if (order[0]) usePlayer.getState().play(order[0], order); };
    const shuffle = () => { const random = shuffleAlbumTracks(allItems).map((t) => t.id); if (random[0]) usePlayer.getState().play(random[0], random); };
    return <CollectionTransition kind="album" viewKey={`detail:${selected}`}><div className={`albums-page albums-detail ${metadata.reciter ? "has-reciters" : "no-reciters"} ${metadata.category ? "has-categories" : "no-categories"}`}>
      <Heading page="albums"><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSelected(null); setTrackQuery(""); setTrackSort("original"); }}><ArrowLeft size={14}/> All albums</button></Heading>
      <section className="album-detail-hero collection-morph-hero" aria-label={`${album.name} details`}><CollectionSurface kind="album" identity={album.name}/>
        <div className="album-detail-art"><ArtworkStack tracks={album.tracks}/></div>
        <div className="album-detail-copy"><span className="eyebrow">{album.untagged ? "UNTAGGED COLLECTION" : "ALBUM"}{album.year ? ` · ${album.year}` : ""}</span><h2>{album.name}</h2><p>{album.untagged ? "Recordings without an album tag" : album.reciter}</p><div className="album-detail-meta"><span>{allItems.length} {allItems.length === 1 ? "recording" : "recordings"}</span>{album.duration !== undefined && <span>{formatTime(album.duration)} total</span>}{album.untagged && <span>On this device</span>}</div>
          <div className="album-detail-actions"><button type="button" className="btn btn-primary" onClick={playAlbum}><Play size={15} fill="currentColor"/> Play {album.untagged ? "collection" : "album"}</button><button type="button" className="btn btn-ghost" onClick={shuffle}><Shuffle size={15}/> Shuffle</button></div>
        </div>
      </section>
      <div className="album-section-heading"><div><span className="eyebrow">IN THIS {album.untagged ? "COLLECTION" : "ALBUM"}</span><h3>Recordings</h3></div><span>{items.length} of {allItems.length}</span></div>
      <div className="toolbar album-toolbar"><InstantSearchBar value={trackQuery} onChange={setTrackQuery} placeholder={`Search inside ${selected}…`} countLabel={`${items.length} of ${allItems.length}`}/><Select ariaLabel="Sort album recordings" value={trackSort} onValueChange={setTrackSort} options={[{value:"original",label:"Order: Library"},{value:"title",label:"Sort: Title"},{value:"duration",label:"Sort: Duration"}]}/></div>
      {trackQuery.trim() && <p className="album-filter-hint">Play {album.untagged ? "collection" : "album"} and Shuffle include all recordings; selecting a row plays the filtered list.</p>}
      {items.length ? <TrackList items={items} playbackContext={items.map((item) => item.id)}/> : <div className="empty-state album-empty" role="status"><Search size={22}/><h2>No matching recordings</h2><p>Try a different title or reciter.</p><button type="button" className="btn btn-ghost btn-sm" onClick={() => setTrackQuery("")}>Clear search</button></div>}
    </div></CollectionTransition>;
  }
  return <CollectionTransition kind="album" viewKey="index"><div className="albums-page albums-index">
    <Heading page="albums" />
    <section className="albums-overview" aria-label="Album collection summary"><div><span className="eyebrow">YOUR COLLECTION</span><h2>Find your next listen.</h2><p>Browse your albums and recordings stored on this device.</p></div><div className="albums-overview-stats"><span><b>{albums.length}</b><small>{albums.length === 1 ? "collection" : "collections"}</small></span><span><b>{tracks.length}</b><small>{tracks.length === 1 ? "recording" : "recordings"}</small></span></div></section>
    {albums.length > 0 && <div className="toolbar album-toolbar"><InstantSearchBar value={albumQuery} onChange={setAlbumQuery} placeholder="Search albums by title, reciter, or track…" countLabel={`${filteredAlbums.length} ${filteredAlbums.length === 1 ? "collection" : "collections"}`}/><Select ariaLabel="Sort albums" value={albumSort} onValueChange={setAlbumSort} options={[{value:"name",label:"Sort: Name"},{value:"count",label:"Sort: Most recordings"}]}/></div>}
    <div className="album-section-heading"><div><span className="eyebrow">{albumQuery ? "SEARCH RESULTS" : "YOUR ALBUMS"}</span><h3>{albumQuery ? "Matching collections" : "Browse collections"}</h3></div><span>{filteredAlbums.length} {filteredAlbums.length === 1 ? "collection" : "collections"}</span></div>
    {filteredAlbums.length === 0 ? <div className="empty-state album-empty" role="status"><Disc3 size={22}/><h2>{albumQuery ? "No matching albums" : "No albums yet"}</h2><p>{albumQuery ? "Try a different album, reciter or recording." : "Add recordings to your library to browse their albums."}</p>{albumQuery && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAlbumQuery("")}>Clear search</button>}</div> : <div className="album-collection-grid">{filteredAlbums.map((item) => <button type="button" className="album-collection-card collection-morph-card" data-collection-key={item.name} key={item.name} onClick={() => { setSelected(item.name); setTrackQuery(""); setTrackSort("original"); }}>
      <CollectionSurface kind="album" identity={item.name}/><div className="album-collection-cover"><ArtworkStack tracks={item.tracks}/><span className="album-open-icon" aria-hidden="true"><ArrowUpRight size={17}/></span></div>
      <div className="album-collection-info"><span className="album-collection-kind">{item.untagged ? "UNTAGGED COLLECTION" : "ALBUM"}</span><b>{item.name}</b><span>{item.untagged ? "Recordings without album tags" : item.reciter}</span><small>{item.tracks.length} {item.tracks.length === 1 ? "recording" : "recordings"}{item.duration !== undefined ? ` · ${formatTime(item.duration)}` : ""}</small></div>
    </button>)}</div>}
  </div></CollectionTransition>;
}

function RecitersPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [reciterQuery, setReciterQuery] = useState("");
  const [trackQuery, setTrackQuery] = useState("");
  const [reciterSort, setReciterSort] = useState("name");
  const [trackSort, setTrackSort] = useState("original");
  const storeTracks = usePlayer((s) => s.tracks);
  const tracks = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  useEffect(() => {
    const intent = usePlayer.getState().pageIntent;
    if (intent?.kind === "reciter" && intent.value) setSelected(intent.value);
    if (intent) usePlayer.getState().setPageIntent(null);
  }, []);
  const collections = useMemo(() => buildReciterCollections(tracks), [tracks]);
  const filteredCollections = useMemo(() => collections.filter((item) => matchesSearchQuery([item.name, ...item.tracks.map((track) => `${track.title} ${track.album}`)], reciterQuery)).sort((a, b) => reciterSort === "count" ? b.tracks.length - a.tracks.length || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)), [collections, reciterQuery, reciterSort]);
  const selectedCollection = collections.find((item) => item.name === selected);
  if (selected) {
    const goBack = () => { setSelected(null); setTrackQuery(""); setTrackSort("original"); };
    if (!selectedCollection) return <CollectionTransition kind="reciter" viewKey={`detail:${selected}`}><div className="albums-page reciters-page"><Heading page="reciters"><button type="button" className="btn btn-ghost btn-sm" onClick={goBack}><ArrowLeft size={14}/> All reciters</button></Heading><Empty title="No recordings in this collection" text="This collection no longer has recordings in your library."/></div></CollectionTransition>;
    const allItems = [...selectedCollection.tracks];
    if (trackSort === "title") allItems.sort((a, b) => a.title.localeCompare(b.title));
    if (trackSort === "duration") allItems.sort((a, b) => (Number.isFinite(a.duration) && a.duration > 0 ? a.duration : Infinity) - (Number.isFinite(b.duration) && b.duration > 0 ? b.duration : Infinity));
    const items = trackQuery.trim() ? allItems.filter((track) => matchesTrackQuery(track, trackQuery)) : allItems;
    const metadata = libraryMetadataColumns(allItems);
    const order = allItems.map((track) => track.id);
    const playAll = () => { if (order[0]) usePlayer.getState().play(order[0], order); };
    const shuffle = () => { const shuffled = shuffleAlbumTracks(allItems).map((track) => track.id); if (shuffled[0]) usePlayer.getState().play(shuffled[0], shuffled); };
    return <CollectionTransition kind="reciter" viewKey={`detail:${selected}`}><div className={`albums-page reciters-page reciters-detail ${metadata.album ? "has-albums" : "no-albums"} ${metadata.category ? "has-categories" : "no-categories"}`}>
      <Heading page="reciters"><button type="button" className="btn btn-ghost btn-sm" onClick={goBack}><ArrowLeft size={14}/> All reciters</button></Heading>
      <section className="album-detail-hero collection-morph-hero" aria-label={`${selectedCollection.name} details`}><CollectionSurface kind="reciter" identity={selectedCollection.name}/><div className="album-detail-art"><ArtworkStack tracks={selectedCollection.tracks}/></div>
        <div className="album-detail-copy"><span className="eyebrow">{selectedCollection.untagged ? "UNTAGGED COLLECTION" : "RECITER / ARTIST"}</span><h2>{selectedCollection.name}</h2><p>{selectedCollection.untagged ? "Recordings without a reciter or artist tag" : "Recordings in your library"}</p>
          <div className="album-detail-meta"><span>{allItems.length} {allItems.length === 1 ? "recording" : "recordings"}</span>{selectedCollection.albumCount > 0 && <span>{selectedCollection.albumCount} {selectedCollection.albumCount === 1 ? "album" : "albums"}</span>}{selectedCollection.duration !== undefined && <span>{formatTime(selectedCollection.duration)} total</span>}</div>
          <div className="album-detail-actions"><button type="button" className="btn btn-primary" onClick={playAll}><Play size={15} fill="currentColor"/> Play collection</button><button type="button" className="btn btn-ghost" onClick={shuffle}><Shuffle size={15}/> Shuffle</button></div>
        </div>
      </section>
      <div className="album-section-heading"><div><span className="eyebrow">IN THIS COLLECTION</span><h3>Recordings</h3></div><span>{items.length} of {allItems.length}</span></div>
      <div className="toolbar album-toolbar"><InstantSearchBar value={trackQuery} onChange={setTrackQuery} placeholder={`Filter recordings by ${selected}…`} countLabel={`${items.length} of ${allItems.length}`}/><Select ariaLabel="Sort reciter recordings" value={trackSort} onValueChange={setTrackSort} options={[{value:"original",label:"Order: Library"},{value:"title",label:"Sort: Title"},{value:"duration",label:"Sort: Duration"}]}/></div>
      {trackQuery.trim() && <p className="album-filter-hint">Play collection and Shuffle include all recordings; selecting a row plays the filtered list.</p>}
      {items.length ? <TrackList items={items} playbackContext={items.map((item) => item.id)}/> : <div className="empty-state album-empty" role="status"><Search size={22}/><h2>No matching recordings</h2><p>Try a different title or album.</p><button type="button" className="btn btn-ghost btn-sm" onClick={() => setTrackQuery("")}>Clear search</button></div>}
    </div></CollectionTransition>;
  }
  return <CollectionTransition kind="reciter" viewKey="index"><div className="albums-page reciters-page reciters-index"><Heading page="reciters"/>
    <section className="albums-overview" aria-label="Reciter collection summary"><div><span className="eyebrow">VOICES IN YOUR LIBRARY</span><h2>Explore your collection.</h2><p>Browse recordings by their reciter or artist tags.</p></div><div className="albums-overview-stats"><span><b>{collections.length}</b><small>{collections.length === 1 ? "collection" : "collections"}</small></span><span><b>{tracks.length}</b><small>{tracks.length === 1 ? "recording" : "recordings"}</small></span></div></section>
    {collections.length > 0 && <div className="toolbar album-toolbar"><InstantSearchBar value={reciterQuery} onChange={setReciterQuery} placeholder="Search reciters, artists, albums or recordings…" countLabel={`${filteredCollections.length} ${filteredCollections.length === 1 ? "collection" : "collections"}`}/><Select ariaLabel="Sort reciters" value={reciterSort} onValueChange={setReciterSort} options={[{value:"name",label:"Sort: Name"},{value:"count",label:"Sort: Most recordings"}]}/></div>}
    <div className="album-section-heading"><div><span className="eyebrow">{reciterQuery ? "SEARCH RESULTS" : "YOUR RECITERS"}</span><h3>{reciterQuery ? "Matching collections" : "Browse voices"}</h3></div><span>{filteredCollections.length} {filteredCollections.length === 1 ? "collection" : "collections"}</span></div>
    {filteredCollections.length === 0 ? <div className="empty-state album-empty" role="status"><Mic2 size={22}/><h2>{reciterQuery ? "No matching reciters" : "No reciters yet"}</h2><p>{reciterQuery ? "Try a different name, album or recording." : "Add recordings to browse their reciter and artist tags."}</p>{reciterQuery && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReciterQuery("")}>Clear search</button>}</div> : <div className="album-collection-grid">{filteredCollections.map((item) => <button type="button" className="album-collection-card reciter-collection-card collection-morph-card" data-collection-key={item.name} key={item.name} onClick={() => { setSelected(item.name); setTrackQuery(""); setTrackSort("original"); }}>
      <CollectionSurface kind="reciter" identity={item.name}/><div className="album-collection-cover"><ArtworkStack tracks={item.tracks}/><span className="album-open-icon" aria-hidden="true"><ArrowUpRight size={17}/></span></div><div className="album-collection-info"><span className="album-collection-kind">{item.untagged ? "UNTAGGED COLLECTION" : "RECITER / ARTIST"}</span><b>{item.name}</b><span>{item.untagged ? "Recordings without artist tags" : "From your library"}</span><small>{item.tracks.length} {item.tracks.length === 1 ? "recording" : "recordings"}{item.albumCount ? ` · ${item.albumCount} ${item.albumCount === 1 ? "album" : "albums"}` : ""}</small></div>
    </button>)}</div>}
  </div></CollectionTransition>;
}

function PlaylistsPage() {
  const playlists = usePlayer((s) => s.playlists);
  const create = usePlayer((s) => s.createPlaylist);
  const rename = usePlayer((s) => s.renamePlaylist);
  const remove = usePlayer((s) => s.removePlaylist);
  const add = usePlayer((s) => s.addToPlaylist);
  const removeTrack = usePlayer((s) => s.removeFromPlaylist);
  const [name, setName] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [playlistTrackQuery, setPlaylistTrackQuery] = useState("");
  const [libraryPickerQuery, setLibraryPickerQuery] = useState("");
  const [playlistOverviewQuery, setPlaylistOverviewQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const storeTracks = usePlayer((s) => s.tracks);
  const snapshots = usePlayer((s) => s.trackSnapshots);
  const library = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  const tracks = storeTracks; // Curated playlists may also contain online tracks or snapshots.
  const selected = playlists.find((p) => p.id === active);
  const activeTracks = useMemo(() => selected ? resolveTrackRefs(selected.ids, tracks, snapshots) : [], [selected, tracks, snapshots]);
  const filteredActiveTracks = useMemo(() => playlistTrackQuery.trim() ? activeTracks.filter((t) => matchesTrackQuery(t, playlistTrackQuery)) : activeTracks, [activeTracks, playlistTrackQuery]);
  const matchingLibraryTracks = useMemo(() => {
    if (!selected) return [];
    const base = library.filter((t) => !selected.ids.includes(t.id));
    return libraryPickerQuery.trim() ? base.filter((t) => matchesTrackQuery(t, libraryPickerQuery)) : base;
  }, [library, selected, libraryPickerQuery]);
  const addableLibraryTracks = libraryPickerQuery.trim() ? matchingLibraryTracks : matchingLibraryTracks.slice(0, 25);
  const filteredPlaylists = useMemo(() => playlists.filter((p) => matchesSearchQuery([p.name], playlistOverviewQuery)), [playlists, playlistOverviewQuery]);
  const closePlaylist = () => { setActive(null); setPlaylistTrackQuery(""); setLibraryPickerQuery(""); setPickerOpen(false); setRenaming(false); setConfirmDelete(false); };
  const openPlaylist = (playlist: { id: string; ids: string[] }) => { setActive(playlist.id); setPlaylistTrackQuery(""); setLibraryPickerQuery(""); setPickerOpen(playlist.ids.length === 0); setRenaming(false); setConfirmDelete(false); };
  const tableClass = (items: Track[]) => { const metadata = libraryMetadataColumns(items); return `library-page playlist-track-table ${metadata.reciter ? "has-reciters" : "no-reciters"} ${metadata.album ? "has-albums" : "no-albums"} ${metadata.category ? "has-categories" : "no-categories"}`; };

  if (selected) {
    const playlistIds = activeTracks.map((track) => track.id);
    const unresolved = selected.ids.length - activeTracks.length;
    const duration = activeTracks.length > 0 && activeTracks.every((track) => Number.isFinite(track.duration) && track.duration > 0) ? activeTracks.reduce((sum, track) => sum + track.duration, 0) : undefined;
    return <CollectionTransition kind="playlist" viewKey={`detail:${selected.id}`}><div className="albums-page playlists-page playlists-detail">
      <Heading page="playlists"><button type="button" className="btn btn-ghost btn-sm" onClick={closePlaylist}><ArrowLeft size={14}/> All playlists</button></Heading>
      <section className="album-detail-hero playlist-detail-hero collection-morph-hero" aria-label={`${selected.name} playlist`}><CollectionSurface kind="playlist" identity={selected.id}/>
        <div className="album-detail-art"><ArtworkStack tracks={activeTracks} /></div>
        <div className="album-detail-copy"><span className="eyebrow">YOUR PLAYLIST · SAVED ON THIS DEVICE</span><h2>{selected.name}</h2><p>Your recordings, together in one place.</p>
          <div className="album-detail-meta"><span>{selected.ids.length} {selected.ids.length === 1 ? "recording" : "recordings"}</span>{duration !== undefined && unresolved === 0 && <span>{formatTime(duration)} total</span>}{unresolved > 0 && <span>{unresolved} unavailable</span>}</div>
          <div className="album-detail-actions"><button type="button" className="btn btn-primary" disabled={!activeTracks.length} onClick={() => { if (playlistIds[0]) usePlayer.getState().play(playlistIds[0], playlistIds); }}><Play size={15} fill="currentColor"/> Play playlist</button><button type="button" className="btn btn-ghost" disabled={!activeTracks.length} onClick={() => { const shuffled = shuffleAlbumTracks(activeTracks).map((track) => track.id); if (shuffled[0]) usePlayer.getState().play(shuffled[0], shuffled); }}><Shuffle size={15}/> Shuffle</button><button type="button" className="btn btn-ghost" aria-expanded={pickerOpen} aria-controls={pickerOpen ? "playlist-library-picker" : undefined} onClick={() => setPickerOpen((open) => !open)}><Plus size={15}/> {pickerOpen ? "Hide library" : "Add recordings"}</button></div>
        </div>
      </section>
      <div className="playlist-manage-bar"><span>Manage playlist</span><div><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setRenameValue(selected.name); setRenaming(true); setConfirmDelete(false); }}>Rename</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setConfirmDelete(true); setRenaming(false); }}>Delete</button></div></div>
      {renaming && <form className="playlist-inline-action" onSubmit={(event) => { event.preventDefault(); if (!renameValue.trim()) return; rename(selected.id, renameValue.trim()); setRenaming(false); }}><label htmlFor="playlist-rename">Playlist name</label><Input id="playlist-rename" aria-label="Rename playlist" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} autoFocus required/><Button type="submit">Save name</Button><Button type="button" variant="ghost" onClick={() => setRenaming(false)}>Cancel</Button></form>}
      {confirmDelete && <div className="playlist-inline-action" role="group" aria-label={`Delete playlist ${selected.name}?`}><span>Delete “{selected.name}”? Recordings stay in your library.</span><Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button><Button type="button" variant="destructive" onClick={() => { remove(selected.id); closePlaylist(); }}>Delete playlist</Button></div>}
      <div className="album-section-heading"><div><span className="eyebrow">YOUR PLAYLIST</span><h3>Recordings</h3></div><span>{filteredActiveTracks.length} of {activeTracks.length}</span></div>
      {activeTracks.length > 0 && <div className="toolbar album-toolbar"><InstantSearchBar value={playlistTrackQuery} onChange={setPlaylistTrackQuery} placeholder={`Search recordings inside “${selected.name}”…`} countLabel={`${filteredActiveTracks.length} of ${activeTracks.length}`}/></div>}
      {playlistTrackQuery.trim() && <p className="album-filter-hint">Playback uses the full playlist, including when the list is filtered.</p>}
      {filteredActiveTracks.length ? <div className={tableClass(activeTracks)}><TrackList items={filteredActiveTracks} playbackContext={playlistIds} allowRemoveFromLibrary={false} onRemove={(t) => removeTrack(selected.id, t.id)}/></div> : <div className="empty-state album-empty" role="status"><ContextIcon size={22}/><h2>{playlistTrackQuery ? "No matching recordings" : "This playlist is ready for you"}</h2><p>{playlistTrackQuery ? "Try another search or clear the filter." : "Add recordings from your library to start listening."}</p>{playlistTrackQuery ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPlaylistTrackQuery("")}>Clear search</button> : !pickerOpen && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPickerOpen(true)}>Add recordings</button>}</div>}
      {pickerOpen && <section id="playlist-library-picker" className="playlist-picker-section" aria-labelledby="playlist-picker-title"><div className="album-section-heading"><div><span className="eyebrow">ADD TO {selected.name.toUpperCase()}</span><h3 id="playlist-picker-title">Library recordings</h3><p>Choose recordings to add to this playlist.</p></div><span>{addableLibraryTracks.length} of {matchingLibraryTracks.length} shown</span></div>
        {library.length > 0 && <div className="toolbar album-toolbar"><InstantSearchBar value={libraryPickerQuery} onChange={setLibraryPickerQuery} placeholder="Search your library by title, reciter, or album to add to this playlist…" countLabel={`${addableLibraryTracks.length} of ${matchingLibraryTracks.length}`}/></div>}
        {addableLibraryTracks.length > 0 ? <div className={tableClass(addableLibraryTracks)}><TrackList items={addableLibraryTracks} allowRemoveFromLibrary={false} onAdd={(t) => { add(selected.id, t.id); notify(`Added “${t.title}” to ${selected.name}`); }}/></div> : <div className="empty-state album-empty" role="status"><Search size={22}/><h2>{library.length ? "No recordings to add" : "Your library is empty"}</h2><p>{library.length ? "Try another search, or all matching recordings are already in this playlist." : "Add local recordings to your library first."}</p>{libraryPickerQuery && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLibraryPickerQuery("")}>Clear library search</button>}</div>}
      </section>}
    </div></CollectionTransition>;
  }
  return <CollectionTransition kind="playlist" viewKey="index"><div className="albums-page playlists-page playlists-index">
    <Heading page="playlists"><form className="new-playlist" onSubmit={(event) => { event.preventDefault(); const trimmed = name.trim(); if (!trimmed) return; create(trimmed); const currentPlaylists = usePlayer.getState().playlists; const created = currentPlaylists[currentPlaylists.length - 1]; setName(""); if (created) openPlaylist(created); }}><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name a new playlist" aria-label="New playlist name"/><button className="btn btn-primary" type="submit" disabled={!name.trim()}><Plus size={15}/> Create</button></form></Heading>
    <section className="albums-overview playlist-overview" aria-label="Playlist overview"><div><span className="eyebrow">MADE BY YOU</span><h2>Your listening, your way.</h2><p>Create a playlist for the recordings you want to return to.</p></div><div className="albums-overview-stats"><span><b>{playlists.length}</b><small>{playlists.length === 1 ? "playlist" : "playlists"}</small></span><span><b>{playlists.reduce((sum, item) => sum + item.ids.length, 0)}</b><small>saved entries</small></span></div></section>
    {playlists.length > 0 && <div className="toolbar album-toolbar"><InstantSearchBar value={playlistOverviewQuery} onChange={setPlaylistOverviewQuery} placeholder="Filter playlists by name…" countLabel={`${filteredPlaylists.length} ${filteredPlaylists.length === 1 ? "playlist" : "playlists"}`}/></div>}
    <div className="album-section-heading"><div><span className="eyebrow">YOUR COLLECTIONS</span><h3>{playlistOverviewQuery ? "Matching playlists" : "Your playlists"}</h3></div><span>{filteredPlaylists.length} {filteredPlaylists.length === 1 ? "playlist" : "playlists"}</span></div>
    {filteredPlaylists.length === 0 ? <div className="empty-state album-empty playlist-overview-empty" role="status"><ContextIcon size={22}/><h2>{playlistOverviewQuery ? "No matching playlists" : "Create your first playlist"}</h2><p>{playlistOverviewQuery ? "Try a different playlist name." : "Name your playlist above, then add recordings inside it."}</p>{playlistOverviewQuery && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPlaylistOverviewQuery("")}>Clear search</button>}</div> : <div className="album-collection-grid">{filteredPlaylists.map((p) => {
      const playlistTracks = resolveTrackRefs(p.ids, tracks, snapshots);
      return <button type="button" className="album-collection-card playlist-card collection-morph-card" data-collection-key={p.id} key={p.id} onClick={() => openPlaylist(p)}><CollectionSurface kind="playlist" identity={p.id}/><div className="album-collection-cover"><ArtworkStack tracks={playlistTracks} /><span className="album-open-icon" aria-hidden="true"><ArrowUpRight size={17}/></span></div><div className="album-collection-info"><span className="album-collection-kind">YOUR PLAYLIST</span><b>{p.name}</b><span>Saved on this device</span><small>{p.ids.length} {p.ids.length === 1 ? "recording" : "recordings"}</small></div></button>;
    })}</div>}
  </div></CollectionTransition>;
}

function FavoritesPage() {
  const ids = usePlayer((state) => state.favorites);
  const tracks = usePlayer((state) => state.tracks);
  const snapshots = usePlayer((state) => state.trackSnapshots);
  const setPage = usePlayer((state) => state.setPage);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("saved");
  // Keep the existing local/downloaded-library scope, including recoverable snapshots.
  const allItems = useMemo(() => resolveTrackRefs(ids, tracks, snapshots).filter(isOfflineTrack), [ids, tracks, snapshots]);
  const items = useMemo(() => {
    const filtered = query.trim() ? allItems.filter((track) => matchesTrackQuery(track, query)) : [...allItems];
    if (sort === "title") filtered.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
    if (sort === "duration") filtered.sort((a, b) => (Number.isFinite(b.duration) ? b.duration : 0) - (Number.isFinite(a.duration) ? a.duration : 0));
    return filtered;
  }, [allItems, query, sort]);
  const playable = allItems.filter((track) => !track.fileMissing);
  const duration = allItems.length > 0 && allItems.every((track) => Number.isFinite(track.duration) && track.duration > 0) ? allItems.reduce((total, track) => total + track.duration, 0) : undefined;
  const metadata = libraryMetadataColumns(allItems);
  const start = (shuffle: boolean) => {
    const queue = (shuffle ? shuffleAlbumTracks(playable) : playable).map((track) => track.id);
    if (queue[0]) usePlayer.getState().play(queue[0], queue);
  };
  return <div className={`albums-page favorites-page library-page ${metadata.reciter ? "has-reciters" : "no-reciters"} ${metadata.album ? "has-albums" : "no-albums"} ${metadata.category ? "has-categories" : "no-categories"}`}>
    <Heading page="favorites"/>
    <section className="favorites-hero" aria-label="Favorites collection summary">
      <div className="favorites-hero-art" aria-hidden="true">{allItems.length ? <ArtworkStack tracks={allItems}/> : <Heart size={38}/>}<span><Heart size={15} fill="currentColor"/></span></div>
      <div className="favorites-hero-copy"><span className="eyebrow">KEPT CLOSE</span><h2>Your favorites, together.</h2><p>The recordings you have marked with a heart, ready whenever you are.</p>
        <div className="album-detail-meta"><span>{allItems.length} {allItems.length === 1 ? "recording" : "recordings"}</span>{duration !== undefined && <span>{formatTime(duration)} total</span>}{allItems.some((track) => track.fileMissing) && <span>{allItems.filter((track) => track.fileMissing).length} missing from library</span>}</div>
        <div className="album-detail-actions"><button type="button" className="btn btn-primary" disabled={!playable.length} onClick={() => start(false)}><Play size={15} fill="currentColor"/> Play all</button><button type="button" className="btn btn-ghost" disabled={!playable.length} onClick={() => start(true)}><Shuffle size={15}/> Shuffle</button></div>
      </div>
    </section>
    <div className="album-section-heading"><div><span className="eyebrow">YOUR COLLECTION</span><h3>{query.trim() ? "Matching recordings" : "Saved recordings"}</h3></div><span>{items.length} {items.length === 1 ? "recording" : "recordings"}</span></div>
    {allItems.length > 0 && <div className="toolbar album-toolbar"><InstantSearchBar value={query} onChange={setQuery} placeholder="Search title, reciter, album or category…" countLabel={`${items.length} of ${allItems.length}`}/><Select ariaLabel="Sort favorites" value={sort} onValueChange={setSort} options={[{value:"saved",label:"Order: Saved"},{value:"title",label:"Sort: Title"},{value:"duration",label:"Sort: Duration"}]}/></div>}
    {query.trim() && items.length > 0 && <p className="album-filter-hint">Play all and Shuffle include all available favorites; selecting a row plays the filtered list.</p>}
    {items.length ? <TrackList items={items} playbackContext={items.map((track) => track.id)}/> : <div className="empty-state album-empty favorites-empty" role="status"><Heart size={23}/><h2>{query.trim() ? "No matching favorites" : "No favorites yet"}</h2><p>{query.trim() ? "Try a different title, reciter, album or category." : "Use the heart on a recording to keep it here for later."}</p>{query.trim() ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuery("")}>Clear search</button> : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPage("library")}><Library size={14}/> Browse recordings</button>}</div>}
  </div>;
}

function RecentPage() {
  const ids = usePlayer((state) => state.recentIds);
  const tracks = usePlayer((state) => state.tracks);
  const snapshots = usePlayer((state) => state.trackSnapshots);
  const setPage = usePlayer((state) => state.setPage);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recent");
  const allItems = useMemo(() => resolveTrackRefs(ids, tracks, snapshots).filter(isOfflineTrack), [ids, tracks, snapshots]);
  const items = useMemo(() => {
    const result = query.trim() ? allItems.filter((track) => matchesTrackQuery(track, query)) : [...allItems];
    if (sort === "title") result.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
    if (sort === "duration") result.sort((a, b) => (Number.isFinite(b.duration) ? b.duration : 0) - (Number.isFinite(a.duration) ? a.duration : 0));
    return result;
  }, [allItems, query, sort]);
  const playable = allItems.filter((track) => !track.fileMissing);
  const missing = allItems.length - playable.length;
  const metadata = libraryMetadataColumns(allItems);
  const start = (shuffle: boolean) => {
    const queue = (shuffle ? shuffleAlbumTracks(playable) : playable).map((track) => track.id);
    if (queue[0]) usePlayer.getState().play(queue[0], queue);
  };
  return <div className={`albums-page favorites-page recent-page library-page ${metadata.reciter ? "has-reciters" : "no-reciters"} ${metadata.album ? "has-albums" : "no-albums"} ${metadata.category ? "has-categories" : "no-categories"}`}>
    <Heading page="recent"/>
    <section className="favorites-hero" aria-label="Recently played summary">
      <div className="favorites-hero-art" aria-hidden="true">{allItems.length ? <ArtworkStack tracks={allItems}/> : <Clock3 size={38}/>}<span><Clock3 size={16}/></span></div>
      <div className="favorites-hero-copy"><span className="eyebrow">YOUR LISTENING HISTORY</span><h2>Pick up where you left off.</h2><p>Revisit recordings you recently started, with the most recent first.</p>
        <div className="album-detail-meta"><span>{allItems.length} {allItems.length === 1 ? "recording" : "recordings"}</span>{missing > 0 && <span>{missing} missing from library</span>}</div>
        <div className="album-detail-actions"><button type="button" className="btn btn-primary" disabled={!playable.length} onClick={() => start(false)}><Play size={15} fill="currentColor"/> Play all</button><button type="button" className="btn btn-ghost" disabled={!playable.length} onClick={() => start(true)}><Shuffle size={15}/> Shuffle</button></div>
      </div>
    </section>
    <div className="album-section-heading"><div><span className="eyebrow">YOUR HISTORY</span><h3>{query.trim() ? "Matching recordings" : "Recently played"}</h3></div><span>{items.length} {items.length === 1 ? "recording" : "recordings"}</span></div>
    {allItems.length > 0 && <div className="toolbar album-toolbar"><InstantSearchBar value={query} onChange={setQuery} placeholder="Search title, reciter, album or category…" countLabel={`${items.length} of ${allItems.length}`}/><Select ariaLabel="Sort recently played" value={sort} onValueChange={setSort} options={[{value:"recent",label:"Order: Recent"},{value:"title",label:"Sort: Title"},{value:"duration",label:"Sort: Duration"}]}/></div>}
    {query.trim() && items.length > 0 && <p className="album-filter-hint">Play all and Shuffle include all available recent recordings; selecting a row plays the filtered list.</p>}
    {items.length ? <TrackList items={items} playbackContext={items.map((track) => track.id)}/> : <div className="empty-state album-empty favorites-empty" role="status"><Clock3 size={23}/><h2>{query.trim() ? "No matching recordings" : "No listening history yet"}</h2><p>{query.trim() ? "Try a different title, reciter, album or category." : "Recordings you start playing will appear here."}</p>{query.trim() ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuery("")}>Clear search</button> : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPage("library")}><Library size={14}/> Browse recordings</button>}</div>}
  </div>;
}

function QueuePage() {
  const queue = usePlayer((s) => s.queue);
  const tracks = usePlayer((s) => s.tracks);
  const snapshots = usePlayer((s) => s.trackSnapshots);
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const play = usePlayer((s) => s.playQueued);
  const removeQueued = usePlayer((s) => s.removeQueued);
  const moveInQueue = usePlayer((s) => s.moveInQueue);
  const shuffleQueue = usePlayer((s) => s.shuffleQueue);
  const clearQueue = usePlayer((s) => s.clearQueue);
  const queueSnapshots = usePlayer((s) => s.queueSnapshots);
  const saveQueueSnapshot = usePlayer((s) => s.saveQueueSnapshot);
  const loadQueueSnapshot = usePlayer((s) => s.loadQueueSnapshot);
  const deleteQueueSnapshot = usePlayer((s) => s.deleteQueueSnapshot);
  const setPage = usePlayer((s) => s.setPage);

  const [queueQuery, setQueueQuery] = useState("");
  const [snapName, setSnapName] = useState("");

  const resolvedQueue = useMemo(
    () =>
      queue
        .map((id, index) => {
          const track = resolveTrackRefs([id], tracks, snapshots)[0];
          return track ? { track, index } : null;
        })
        .filter((entry): entry is { track: Track; index: number } => entry !== null),
    [queue, tracks, snapshots],
  );

  const visibleQueue = useMemo(
    () =>
      queueQuery.trim()
        ? resolvedQueue.filter(({ track }) => matchesTrackQuery(track, queueQuery))
        : resolvedQueue,
    [resolvedQueue, queueQuery],
  );

  const metadata = useMemo(() => libraryMetadataColumns(resolvedQueue.map(({ track }) => track)), [resolvedQueue]);
  const currentTrack = useMemo(
    () => resolvedQueue.find((item) => item.track.id === currentId)?.track ?? null,
    [resolvedQueue, currentId],
  );

  return (
    <div className={`queue-page ${metadata.reciter ? "has-reciters" : "no-reciters"} ${metadata.album ? "has-albums" : "no-albums"}`}>
      <Heading page="queue">
        <div className="queue-head-actions">
          {resolvedQueue.length > 2 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                shuffleQueue();
                notify("Shuffled upcoming queue");
              }}
            >
              <Shuffle size={14} /> Shuffle queue
            </button>
          )}
          {resolvedQueue.length > 0 && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                clearQueue();
                notify("Cleared play queue");
              }}
            >
              <Trash2 size={14} /> Clear queue ({resolvedQueue.length})
            </button>
          )}
        </div>
      </Heading>

      {currentTrack && (
        <div className="hero-now queue-current">
          <div className="hero-now-art queue-current-art">
            <Artwork track={currentTrack} />
          </div>
          <div className="hero-now-text">
            <span className="eyebrow">{playing ? "NOW PLAYING" : "CURRENT RECORDING · PAUSED"}</span>
            <h2 title={currentTrack.title}>{currentTrack.title}</h2>
            <p>{[
              meaningfulLibraryReciter(currentTrack.reciter) ? currentTrack.reciter : null,
              meaningfulLibraryAlbum(currentTrack.album) ? currentTrack.album : null,
              formatTime(currentTrack.duration),
            ].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
      )}

      {resolvedQueue.length > 0 && (
        <div className="toolbar">
          <InstantSearchBar
            value={queueQuery}
            onChange={setQueueQuery}
            placeholder="Filter tracks in queue by title, reciter, or album…"
            countLabel={`${visibleQueue.length} of ${resolvedQueue.length} in queue`}
          />
        </div>
      )}

      {resolvedQueue.length > 0 && <div className="queue-list-label"><span>{queueQuery.trim() ? "MATCHING RECORDINGS" : "QUEUE ORDER"}</span><span>{visibleQueue.length} {visibleQueue.length === 1 ? "recording" : "recordings"}</span></div>}
      {visibleQueue.length === 0 ? (
        <div className="empty-state queue-empty" role="status">
          <div className="empty-glyph">{resolvedQueue.length && queueQuery ? <Search size={24} /> : <ListOrdered size={24} />}</div>
          <h2>{resolvedQueue.length && queueQuery ? "No matching recordings" : "Your play queue is empty"}</h2>
          <p>{resolvedQueue.length && queueQuery ? "Try a different title, reciter, or album." : "Play a recording or add tracks to your queue to start listening."}</p>
          {resolvedQueue.length && queueQuery ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQueueQuery("")}>Clear search</button> : <button type="button" className="btn btn-primary btn-sm" onClick={() => setPage("library")}><Library size={15} /> Browse library</button>}
        </div>
      ) : (
        <div className="list queue-page-list">
          <div className="list-head queue-page-head">
            <span className="queue-number">#</span>
            <span className="queue-title">Title</span>
            <span className="queue-reciter">Reciter</span>
            <span className="queue-album">Album</span>
            <span className="queue-duration">Duration</span>
            <span className="queue-controls">Actions</span>
          </div>
          {visibleQueue.map(({ track, index }) => {
            const isCurrent = track.id === currentId;
            return (
              <div
                key={`${track.id}-${index}`}
                className={`list-row queue-page-row ${isCurrent ? "row-current" : ""}`}
                onClick={() => play(track.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    play(track.id);
                  }
                }}
              >
                <span className="row-index queue-number">
                  {isCurrent && playing ? (
                    <span className="playing-bars" aria-label="Playing">
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : (
                    <span className="row-number">{String(index + 1).padStart(2, "0")}</span>
                  )}
                </span>
                <div className="row-track queue-title">
                  <div className="mini-art">
                    <Artwork track={track} size="small" />
                  </div>
                  <div className="meta">
                    <b title={track.title} dir="auto">{track.title}</b>
                    {isCurrent && <small className="queue-current-label">{playing ? "Now playing" : "Paused"}</small>}
                    <small className="queue-mobile-detail">{[meaningfulLibraryReciter(track.reciter) ? track.reciter : null, formatTime(track.duration)].filter(Boolean).join(" · ")}</small>
                  </div>
                </div>
                <span className="row-reciter queue-reciter" title={track.reciter}>{meaningfulLibraryReciter(track.reciter) ? track.reciter : "—"}</span>
                <span className="row-album queue-album" title={track.album}>{meaningfulLibraryAlbum(track.album) ? track.album : "—"}</span>
                <span className="row-time queue-duration">{formatTime(track.duration)}</span>
                <span
                  className="row-actions queue-controls"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="tool-btn"
                    style={{ width: 28, height: 28 }}
                    disabled={index === 0}
                    title="Move up in queue"
                    aria-label={`Move ${track.title} up`}
                    onClick={() => moveInQueue(index, index - 1)}
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="tool-btn"
                    style={{ width: 28, height: 28 }}
                    disabled={index === queue.length - 1}
                    title="Move down in queue"
                    aria-label={`Move ${track.title} down`}
                    onClick={() => moveInQueue(index, index + 1)}
                  >
                    <ChevronDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="tool-btn row-delete-btn"
                    style={{ width: 28, height: 28 }}
                    title="Remove from queue"
                    aria-label={`Remove ${track.title} from queue`}
                    onClick={() => {
                      removeQueued(track.id);
                      notify(`Removed “${track.title}” from queue`);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Queue Snapshots */}
      <section className="section queue-snapshots">
        <div className="section-head queue-snapshots-head">
          <div>
            <span className="eyebrow">SAVED QUEUES</span>
            <h2>Queue snapshots</h2>
            <p>Save this lineup and bring it back whenever you like.</p>
          </div>
          {resolvedQueue.length > 0 && (
            <form
              className="queue-snapshot-form"
              onSubmit={(e) => {
                e.preventDefault();
                const label = snapName.trim() || `Queue (${resolvedQueue.length} tracks)`;
                saveQueueSnapshot(label);
                setSnapName("");
                notify(`Saved queue snapshot “${label}”`);
              }}
            >
              <Input
                value={snapName}
                onChange={(e) => setSnapName(e.target.value)}
                placeholder="Snapshot name (optional)"
                aria-label="Snapshot name"
                className="queue-snapshot-name"
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Save size={14} /> Save current queue
              </button>
            </form>
          )}
        </div>
        {queueSnapshots.length === 0 ? (
          <div className="queue-snapshots-empty"><ListOrdered size={19} aria-hidden="true" /><span>No saved queues yet. {resolvedQueue.length ? "Save your current queue to find it here later." : "Build a queue, then save it for later."}</span></div>
        ) : (
          <div className="queue-snapshot-list">
            {queueSnapshots.map((snap) => (
              <div key={snap.at} className="queue-snapshot-card">
                <ArtworkStack tracks={resolveTrackRefs(snap.ids, tracks, snapshots)} compact />
                <div className="queue-snapshot-info">
                  <b title={snap.name}>{snap.name}</b>
                  <span>{snap.ids.length} recording{snap.ids.length === 1 ? "" : "s"}{Number.isFinite(snap.at) ? ` · Saved ${new Date(snap.at).toLocaleDateString()}` : ""}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => {
                    loadQueueSnapshot(snap.at);
                    notify(`Restored queue “${snap.name}”`);
                  }}
                >
                  Restore
                </button>
                <button
                  type="button"
                  className="icon-btn queue-snapshot-delete"
                  onClick={() => deleteQueueSnapshot(snap.at)}
                  aria-label={`Delete snapshot ${snap.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const normalizePath = (value: string) => value.replace(/\\/g, "/").replace(/\/+$/, "");
const isPathInside = (root: string, candidate?: string) => {
  if (!candidate) return false;
  const esc = normalizePath(root);
  const file = normalizePath(candidate);
  if (/^[a-zA-Z]:/i.test(esc)) return file.toLowerCase().startsWith(`${esc.toLowerCase()}/`);
  return file.startsWith(`${esc}/`);
};

function FoldersPage({ onImportFolder }: { onImportFolder: () => void }) {
  const folders = usePlayer((s) => s.folders),
    addedFiles = usePlayer((s) => s.addedFiles),
    excludedPaths = usePlayer((s) => s.excludedPaths),
    removeTracksFromLibrary = usePlayer((s) => s.removeTracksFromLibrary),
    restoreExcludedPaths = usePlayer((s) => s.restoreExcludedPaths),
    setAddedFiles = usePlayer((s) => s.setAddedFiles),
    loading = usePlayer((s) => s.libraryLoading),
    error = usePlayer((s) => s.libraryError),
    allTracks = usePlayer((s) => s.tracks),
    removeFolder = usePlayer((s) => s.removeFolder);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [confirmClearFiles, setConfirmClearFiles] = useState(false);
  const [pathQuery, setPathQuery] = useState("");
  const localTracks = allTracks.filter((track) => !track.source || track.source === "local");
  const sessionCount = allTracks.filter((track) => track.id.startsWith("browser-file:")).length;
  const visibleFolders = folders.filter((path) => matchesSearchQuery([path], pathQuery));
  const visibleFiles = addedFiles.filter((path) => matchesSearchQuery([path], pathQuery));
  const pendingCount = pendingRemove
    ? allTracks.filter((t) => isPathInside(pendingRemove, t.path)).length
    : 0;

  const removeSingleAddedFile = (filePath: string) => {
    const norm = normalizePath(filePath).toLowerCase();
    const matchingTrackIds = allTracks
      .filter((t) => normalizePath(t.path ?? t.id).toLowerCase() === norm)
      .map((t) => t.id);
    if (matchingTrackIds.length > 0) {
      removeTracksFromLibrary(matchingTrackIds);
    } else {
      setAddedFiles(addedFiles.filter((p) => normalizePath(p).toLowerCase() !== norm));
    }
    notify("Removed imported audio file from library");
  };

  return (
    <div className="albums-page folders-page">
      {pendingRemove && (
        <Modal
          title="Remove folder"
          label="Remove folder from library"
          icon={<Trash2 size={16} />}
          onClose={() => setPendingRemove(null)}
          width={480}
        >
          <div className="remove-folder-body">
            <p className="remove-folder-path" title={pendingRemove}>{pendingRemove}</p>
            <p className="remove-folder-copy">
              <b>{pendingCount} recording{pendingCount === 1 ? "" : "s"}</b> will leave your
              library — the queue and album/artist listings will no longer show them.{" "}
              <b>Files on disk are never deleted.</b> Favorites, playlists, recent listening
              and Insights are kept and will reappear if you add the folder again — downloaded
              files outside this folder are not affected.
            </p>
            <div className="remove-folder-actions">
              <button className="btn btn-ghost" onClick={() => setPendingRemove(null)}>Keep folder</button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  removeFolder(pendingRemove);
                  setPendingRemove(null);
                }}
              >
                <Trash2 size={14} /> Remove from library
              </button>
            </div>
          </div>
        </Modal>
      )}
      <Heading page="folders">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {excludedPaths.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                restoreExcludedPaths();
                notify("Restored excluded recordings — rescan or add folder to reload them.");
              }}
            >
              <RotateCcw size={15} /> Restore {excludedPaths.length} excluded
            </button>
          )}
        </div>
      </Heading>
      {error && <div className="folders-error" role="alert">{error}</div>}
      <section className="favorites-hero folders-hero" aria-label="Local sources summary">
        <div className="folders-hero-icon" aria-hidden="true"><HardDrive size={30}/></div>
        <div className="favorites-hero-copy"><span className="eyebrow">ON THIS DEVICE</span><h2>{isNativeDesktop ? "Your recordings, your device." : "Your listening session."}</h2><p>{isNativeDesktop ? "Folders and imported audio files are indexed locally. Removing them from the library does not delete files on disk." : "Choose audio files for this browser session. They stay on your device and are not retained after refreshing."}</p>
          <div className="album-detail-meta">{isNativeDesktop ? <><span>{folders.length} {folders.length === 1 ? "folder" : "folders"}</span><span>{addedFiles.length} imported {addedFiles.length === 1 ? "file" : "files"}</span><span>{localTracks.length} local {localTracks.length === 1 ? "recording" : "recordings"}</span></> : <span>{sessionCount} session {sessionCount === 1 ? "recording" : "recordings"}</span>}{excludedPaths.length > 0 && <span>{excludedPaths.length} excluded</span>}</div>
          <div className="album-detail-actions"><button type="button" className="btn btn-primary" disabled={loading} onClick={onImportFolder}><FolderPlus size={15}/>{isNativeDesktop ? "Add folder" : "Add audio files"}</button><button type="button" className="btn btn-ghost" onClick={() => usePlayer.getState().setPage("library")}><Library size={15}/> Browse recordings</button></div>
        </div>
      </section>
      {isNativeDesktop && (folders.length > 0 || addedFiles.length > 0) && <div className="toolbar album-toolbar"><InstantSearchBar value={pathQuery} onChange={setPathQuery} placeholder="Search folder and file paths…" countLabel={`${visibleFolders.length + visibleFiles.length} of ${folders.length + addedFiles.length}`}/></div>}
      {isNativeDesktop && folders.length === 0 && addedFiles.length === 0 && <div className="empty-state album-empty folders-empty"><FolderPlus size={23}/><h2>No local sources yet</h2><p>Add a folder or drag audio files into the app to build your library.</p></div>}
      {pathQuery.trim() && visibleFolders.length + visibleFiles.length === 0 && <div className="empty-state album-empty folders-empty" role="status"><Search size={23}/><h2>No matching paths</h2><p>Try a different folder or filename.</p><button type="button" className="btn btn-ghost btn-sm" onClick={() => setPathQuery("")}>Clear search</button></div>}

      {visibleFolders.length > 0 && (
        <section className="section" style={{ marginTop: 18 }}>
          <div className="section-head">
            <div>
              <span className="eyebrow">WATCHED DIRECTORIES</span>
              <h2>Indexed folders ({folders.length})</h2>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {visibleFolders.map((folder) => {
              const folderTracks = allTracks.filter((t) => isPathInside(folder, t.path));
              const count = folderTracks.length;
              return (
                <div key={folder} className="stats-panel folder-row">
                  <ArtworkStack tracks={folderTracks} compact />
                  <span className="folder-path" title={folder}>{folder}</span>
                  <span className="eyebrow">{count} TRACKS</span>
                  <button
                    className="icon-btn folder-remove"
                    onClick={() => setPendingRemove(folder)}
                    aria-label={`Remove folder ${folder}`}
                    title="Remove from library (files stay on disk)"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {visibleFiles.length > 0 && (
        <section className="section" style={{ marginTop: 22 }}>
          <div className="section-head">
            <div>
              <span className="eyebrow">INDIVIDUAL AUDIO FILES</span>
              <h2>Directly imported files ({addedFiles.length})</h2>
            </div>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setConfirmClearFiles(true)}
            >
              <Trash2 size={14} /> Clear all imported files
            </button>
          </div>
          {confirmClearFiles && <div className="playlist-inline-action folders-confirm" role="group" aria-label="Clear all imported files"><span>Remove all {addedFiles.length} imported files from the library? Files on disk will not be deleted.</span><button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmClearFiles(false)}>Cancel</button><button type="button" className="btn btn-danger btn-sm" onClick={() => {
            const norms = new Set(addedFiles.map((p) => normalizePath(p).toLowerCase()));
            const ids = allTracks.filter((t) => norms.has(normalizePath(t.path ?? t.id).toLowerCase())).map((t) => t.id);
            removeTracksFromLibrary(ids); setAddedFiles([]); setConfirmClearFiles(false); notify("Removed all individually imported files from library");
          }}>Remove all from library</button></div>}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {visibleFiles.map((filePath) => (
              <div key={filePath} className="stats-panel folder-row">
                <span className="folder-icon"><FileAudio size={16} /></span>
                <span className="folder-path" title={filePath}>{filePath}</span>
                <span className="eyebrow">AUDIO FILE</span>
                <button
                  type="button"
                  className="icon-btn folder-remove"
                  onClick={() => removeSingleAddedFile(filePath)}
                  aria-label={`Remove file ${filePath}`}
                  title="Remove this file from library (file stays on disk)"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading && <p className="folders-loading" role="status">Scanning folder metadata…</p>}
    </div>
  );
}

function AccountSettingsRow() {
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const accountName = usePlayer((s) => s.accountName);
  const accountAvatar = usePlayer((s) => s.accountAvatar);
  const unread = usePlayer((s) => s.unreadNotifications);
  const setPage = usePlayer((s) => s.setPage);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  useEffect(() => { setSyncMessage(""); }, [signedInEmail]);
  const refreshFavorites = async () => {
    setSyncing(true);
    setSyncMessage("");
    try {
      const count = await refreshAccountFavorites();
      setSyncMessage(`Fetched ${count} account favorite${count === 1 ? "" : "s"}.`);
    } catch (error) {
      setSyncMessage(error instanceof Error ? error.message : "Could not fetch favorites. Please try again.");
    } finally { setSyncing(false); }
  };
  return (
    <div className="account-settings-content">
      <div className="account-settings-identity">
        {signedInEmail ? <Avatar url={accountAvatar} name={accountName} email={signedInEmail} size={46} /> : <span className="account-settings-avatar" aria-hidden="true"><CircleUserRound size={23} /></span>}
        <div className="account-settings-person">
          <span className={`account-connection-status ${signedInEmail ? "is-connected" : ""}`}><i aria-hidden="true" />{signedInEmail ? "SIGNED IN" : "NOT SIGNED IN"}</span>
          <b>{signedInEmail ? (accountName || signedInEmail) : "Connect your account"}</b>
          <small dir="auto">{signedInEmail ? (accountName ? signedInEmail : "Your account is connected on this device") : "Sign in to access your online library."}</small>
          {signedInEmail && unread > 0 && <small>{unread} unread notification{unread === 1 ? "" : "s"}</small>}
        </div>
      </div>
      <p className="account-settings-description">{signedInEmail ? "Manage your profile, notifications and account connection." : "Sign in to stream the catalog and use the desktop backup and account features."}</p>
      {signedInEmail && <DesktopSyncControl />}
      {signedInEmail && <div className="account-settings-sync">
        <p className="account-settings-description">Fetch online favorites from your account. This only adds favorites on this device; it does not upload local files, settings or playlists, or remove favorites.</p>
        <Button size="sm" variant="ghost" onClick={() => void refreshFavorites()} disabled={syncing}>
          <RotateCcw size={14} /> {syncing ? "Fetching favorites…" : "Fetch account favorites"}
        </Button>
        {syncMessage && <p role="status" className="account-settings-description">{syncMessage}</p>}
      </div>}
      <Button size="sm" variant={signedInEmail ? "ghost" : "default"} onClick={() => setPage("account")}>
        <CircleUserRound size={14} /> {signedInEmail ? "Manage account" : "Sign in"} <ChevronRight size={14} aria-hidden="true" />
      </Button>
    </div>
  );
}

function settingsRadioKeys(event: React.KeyboardEvent<HTMLDivElement>) {
  const { key, currentTarget } = event;
  if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(key)) return;
  const buttons = [...currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')];
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0 || buttons.length === 0) return;
  const next = key === "Home" ? 0 : key === "End" ? buttons.length - 1 : (index + (key === "ArrowRight" || key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
  event.preventDefault(); buttons[next]?.focus(); buttons[next]?.click();
}

function LanguageSettingsRow() {
  const uiLanguage = usePlayer((s) => s.uiLanguage);
  const setUiLanguage = usePlayer((s) => s.setUiLanguage);
  return (
    <div className="language-settings-content">
      <div className="language-settings-copy"><b>App language</b><small>Choose a language for navigation and common actions.</small></div>
      <div className="language-options" role="radiogroup" aria-label="Interface language" onKeyDown={settingsRadioKeys}>
        {([["en", "English", "English", "Left to right"], ["ur", "اردو", "Urdu", "Right to left"], ["ar", "العربية", "Arabic", "Right to left"]] as const).map(([id, label, name, direction]) => (
          <button key={id} type="button" role="radio" aria-checked={uiLanguage === id} className={uiLanguage === id ? "selected" : ""} onClick={() => setUiLanguage(id)}>
            <span className="language-option-name"><b lang={id} dir="auto">{label}</b>{uiLanguage === id && <Check size={15} aria-hidden="true" />}</span>
            <span>{id === "en" ? direction : `${name} · ${direction}`}</span>
          </button>
        ))}
      </div>
      <p className="language-settings-note">Urdu and Arabic use a right-to-left layout. Some interface text remains in English; Qur’an translations are selected separately in the reader.</p>
    </div>
  );
}

function PrayerAlertRow() {
  const prayerAlerts = usePlayer((s) => s.prayerAlerts);
  const setPrayerAlerts = usePlayer((s) => s.setPrayerAlerts);
  const setPage = usePlayer((s) => s.setPage);
  const placeId = usePlayer((s) => s.prayerPlaceId);
  const custom = usePlayer((s) => s.prayerCustom);
  const method = usePlayer((s) => s.prayerMethod);
  const madhab = usePlayer((s) => s.prayerMadhab);
  const place = custom?.label || prayerPlaces.find((item) => item.id === placeId)?.label || prayerPlaces[0]!.label;
  const methodLabel = prayerMethods.find((item) => item.id === method)?.label || "Default method";
  return (
    <div className="prayer-alert-settings">
      <div className="prayer-alert-main">
        <span className="prayer-alert-icon" aria-hidden="true"><Bell size={20} /></span>
        <div className="prayer-alert-main-copy">
          <span className={`prayer-alert-status ${prayerAlerts ? "is-enabled" : ""}`}><i aria-hidden="true" />{prayerAlerts ? "ALERTS ON" : "ALERTS OFF"}</span>
          <b>Prayer-time alerts</b>
          <p>{prayerAlerts ? "Reminders are enabled for the five daily prayers." : "Turn on reminders for the five daily prayers."}</p>
        </div>
        <Switch aria-label="Prayer-time alerts" checked={prayerAlerts} onCheckedChange={(v) => setPrayerAlerts(v)} />
      </div>
      <div className="prayer-alert-prayers" aria-label="Prayers covered"><span>Fajr</span><span>Dhuhr</span><span>Asr</span><span>Maghrib</span><span>Isha</span></div>
      <div className="prayer-alert-details">
        <div className="prayer-alert-details-heading"><span className="prayer-alert-details-icon" aria-hidden="true"><MapPin size={16} /></span><div><b>Location &amp; calculation</b><small>Used to determine your prayer times</small></div></div>
        <div className="prayer-alert-facts"><div><span>LOCATION</span><b dir="auto">{place}</b></div><div><span>METHOD</span><b>{methodLabel}</b></div><div><span>ASR</span><b>{madhab === "shafi" ? "Standard" : "Hanafi"}</b></div></div>
        <Button size="sm" variant="ghost" onClick={() => setPage("worship")}><MoonStar size={14} /> Manage in Worship <ChevronRight size={14} aria-hidden="true" /></Button>
      </div>
      <p className="prayer-alert-notice"><b>When reminders appear</b><span>Alerts are checked only while the app is open. System notifications require permission; if unavailable, an in-app message is shown instead.</span></p>
    </div>
  );
}

// About & updates is placed at the top of Settings per user request.
const SETTINGS_SECTIONS = [
  { id: "about", label: "About & updates", icon: BookOpen },
  { id: "appearance", label: "Appearance & power", icon: Palette },
  { id: "sound", label: "Sound & playback", icon: AudioLines },
  { id: "account", label: "Account & language", icon: CircleUserRound },
  { id: "worship", label: "Prayer alerts", icon: MoonStar },
  { id: "local", label: "Local library", icon: HardDrive },
] as const;
type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];

const CURATED_ACCENTS = [
  "#ff7182", "#f39c6b", "#e5c07b", "#a7d78f", "#8dd6c7",
  "#79c8ee", "#b8a6ff", "#fa8baf", "#6fe0c0", "#bd9aff",
];
const ALL_ACCENTS = Array.from(
  new Set([...CURATED_ACCENTS, ...themes.map((t) => t.accent)]),
);

function SettingsPage() {
  const theme = usePlayer((s) => s.theme),
    setTheme = usePlayer((s) => s.setTheme),
    accent = usePlayer((s) => s.accent),
    setAccent = usePlayer((s) => s.setAccent),
    surfaceMaterial = usePlayer((s) => s.surfaceMaterial),
    setSurfaceMaterial = usePlayer((s) => s.setSurfaceMaterial),
    appearanceMode = usePlayer((s) => s.appearanceMode),
    setAppearanceMode = usePlayer((s) => s.setAppearanceMode),
    powerMode = usePlayer((s) => s.powerMode),
    setPowerMode = usePlayer((s) => s.setPowerMode),
    visualizerQuality = usePlayer((s) => s.visualizerQuality),
    setVisualizerQuality = usePlayer((s) => s.setVisualizerQuality),
    visualizerFps = usePlayer((s) => s.visualizerFps),
    setVisualizerFps = usePlayer((s) => s.setVisualizerFps),
    speed = usePlayer((s) => s.speed),
    setSpeed = usePlayer((s) => s.setSpeed),
    viz = usePlayer((s) => s.viz),
    setViz = usePlayer((s) => s.setViz),
    volume = usePlayer((s) => s.volume),
    setVolume = usePlayer((s) => s.setVolume),
    crossfade = usePlayer((s) => s.crossfade),
    setCrossfade = usePlayer((s) => s.setCrossfade);
  const setEqualizerPreset = usePlayer((s) => s.setEqualizerPreset);
  const setEqualizerEnabled = usePlayer((s) => s.setEqualizerEnabled);
  const setEqualizerDefault = () => setEqualizerPreset("Flat", [0, 0, 0, 0, 0]);
  const rootRef = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<SettingsSectionId>("about");
  const [confirmReset, setConfirmReset] = useState(false);
  const setPage = usePlayer((s) => s.setPage);
  const localTracks = usePlayer((s) => s.tracks);
  const folders = usePlayer((s) => s.folders);
  const importedFiles = usePlayer((s) => s.addedFiles);
  const downloads = usePlayer((s) => s.downloads);

  // Estimate the monitor refresh rate without overwriting a saved selection.
  const monitorHz = useMonitorRefreshRate();
  const fpsAboveMonitor = visualizerFps !== "auto" && visualizerFps > monitorHz;
  // Scroll-spy for the section rail.
  useEffect(() => {
    const groups = Array.from(
      document.querySelectorAll<HTMLElement>("[data-settings-section]"),
    );
    if (!groups.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-settings-section");
            if (id) setSection(id as SettingsSectionId);
          }
        }
      },
      { root: rootRef.current?.closest(".canvas-scroll") ?? null, rootMargin: "-10% 0px -75% 0px", threshold: 0 },
    );
    groups.forEach((group) => observer.observe(group));
    return () => observer.disconnect();
  }, []);

  const jumpTo = (id: SettingsSectionId) => {
    setSection(id);
    const quiet = powerMode === "power-saver" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rootRef.current?.querySelector(`[data-settings-section="${id}"]`)
      ?.scrollIntoView({ behavior: quiet ? "auto" : "smooth", block: "start" });
  };

  const resetAppearanceAndSound = () => {
    setTheme("watermelon");
    setAppearanceMode("system");
    setPowerMode("balanced");
    setAccent("#ff7182");
    setSurfaceMaterial("acrylic");
    setVisualizerQuality("balanced");
    setVisualizerFps("auto");
    setViz("Spectrum");
    setSpeed(1);
    setVolume(72);
    setCrossfade({ enabled: false, seconds: 4 });
    setEqualizerDefault();
    setEqualizerEnabled(true);
    setConfirmReset(false);
    notify("Appearance and sound settings restored to defaults.");
  };

  return (
    <>
      <Heading page="settings" />
      <div className="settings-shell" ref={rootRef}>
        <div className="settings-intro"><div className="settings-intro-icon"><Settings size={21}/></div><div><span className="eyebrow">YOUR SPACE, YOUR PREFERENCES</span><h2>Make IslamicLib yours.</h2><p>Choose a section below. Changes are saved as you make them.</p></div><span className="settings-intro-badge">SAVED ON THIS DEVICE</span></div>
        <nav className="settings-topbar" aria-label="Settings sections">
          <div className="settings-topbar-inner">
            {SETTINGS_SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={section === id ? "location" : undefined}
                className={`settings-tab ${section === id ? "active" : ""}`}
                onClick={() => jumpTo(id)}
              >
                <Icon size={14} aria-hidden />
                <span>{label}</span>
                {section === id && <motion.span layoutId="settings-tab-underline" className="settings-tab-underline" />}
              </button>
            ))}
          </div>
        </nav>

        <div className="settings-stack">
          {/* ---------- ABOUT & UPDATES (AT TOP OF SETTINGS) ---------- */}
          <section className="settings-group" data-settings-section="about" aria-label="About and updates">
            <div className="about-hero"><div className="about-hero-mark"><img src="/brand/islamiclib-mark.svg" alt=""/></div><div className="about-hero-copy"><span className="eyebrow">ABOUT &amp; UPDATES</span><h2>Built for a mindful listening experience.</h2><p>Your local recordings, the online catalog, Qur&apos;an and worship tools, together in one place.</p></div><span className="about-hero-platform">DESKTOP FOR WINDOWS</span></div>
            <div className="about-layout">
              <UpdateChecker settings />
              <section className="about-developer" aria-labelledby="settings-developer-title">
                <div className="about-developer-heading"><div className="about-credit-avatar" aria-hidden="true">MS</div><div><span className="eyebrow">DEVELOPER</span><h3 id="settings-developer-title">Mohammad Shariq</h3><p>Creator of IslamicLib</p></div></div>
                <p className="about-developer-copy">Explore the project and connect with the developer through the links below.</p>
                <div className="about-developer-links">
                  <a href="https://github.com/ShariqYT" onClick={(event) => { event.preventDefault(); openExternal("https://github.com/ShariqYT"); }}><span className="about-link-icon"><Code2 size={17}/></span><span><b>GitHub</b><small>github.com/ShariqYT</small></span><ArrowUpRight size={16}/></a>
                  <a href="https://www.linkedin.com/in/mohd-shariq-sheikh/" onClick={(event) => { event.preventDefault(); openExternal("https://www.linkedin.com/in/mohd-shariq-sheikh/"); }}><span className="about-link-icon"><Briefcase size={17}/></span><span><b>LinkedIn</b><small>Professional profile</small></span><ArrowUpRight size={16}/></a>
                  <a href="https://shariqmohammad.vercel.app" onClick={(event) => { event.preventDefault(); openExternal("https://shariqmohammad.vercel.app"); }}><span className="about-link-icon"><Globe size={17}/></span><span><b>Website</b><small>shariqmohammad.vercel.app</small></span><ArrowUpRight size={16}/></a>
                </div>
              </section>
            </div>
          </section>

          {/* ---------- APPEARANCE & POWER ---------- */}
          <section className="settings-group appearance-settings" data-settings-section="appearance">
            <div className="settings-group-title">
              <span className="eyebrow">THE ROOM &amp; PERFORMANCE</span>
              <h2><span className="settings-group-icon"><Palette size={15} /></span> Appearance &amp; Power Options</h2>
              <p>Choose the look and performance balance that feels right. Changes are saved on this device.</p>
            </div>
            <div className="appearance-summary" aria-label="Current appearance"><span><b>Atmosphere</b> {themes.find((item) => item.id === theme)?.name ?? theme}</span><span><b>Material</b> {surfaceMaterials.find((item) => item.id === surfaceMaterial)?.name ?? surfaceMaterial}</span><span><b>Profile</b> {powerMode === "power-saver" ? "Power Saving" : powerMode === "balanced" ? "Balanced" : "Full Effects"}</span></div>

            <div className="appearance-controls">
            <div className="setting-row settings-profile-row">
              <div className="label">
                <b>Power &amp; graphics profile</b>
                <small>
                  {powerMode === "power-saver"
                    ? "Uses solid surfaces, reduces motion and effects, and pauses the visualizer. Saved visualizer settings are kept."
                    : powerMode === "balanced"
                      ? "Caps the visualizer at 60 FPS, limits its resolution and detail, reduces panel blur and uses Mica on supported Windows systems."
                      : "Uses your selected visualizer quality and frame rate, richer effects and Acrylic on supported Windows systems."}
                </small>
              </div>
              <div className="mode-switch" role="radiogroup" aria-label="Power and graphics profile" onKeyDown={settingsRadioKeys}>
                {(
                  [
                    ["power-saver", BatteryCharging, "Power Saving"],
                    ["balanced", Gauge, "Balanced"],
                    ["performance", Zap, "Full Effects"],
                  ] as const
                ).map(([id, Icon, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={powerMode === id}
                    className={powerMode === id ? "selected" : ""}
                    onClick={() => setPowerMode(id as PowerMode)}
                  >
                    <Icon size={13} /> {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="graphics-auto">
              <p>New installs choose an initial profile from available graphics information. Detection may be unavailable or report an integrated GPU on hybrid systems. You can choose any profile.</p>
              <button type="button" onClick={() => setPowerMode(detectGraphicsProfile())}>Use recommended profile</button>
            </div>

            <div className="setting-row">
              <div className="label"><b>Interface appearance</b><small>System follows your OS; light and dark pin one mode</small></div>
              <div className="mode-switch" role="radiogroup" aria-label="Interface appearance" onKeyDown={settingsRadioKeys}>
                {([["system", Monitor, "System"], ["light", Sun, "Light"], ["dark", Moon, "Dark"]] as const).map(([id, Icon, label]) => (
                  <button key={id} role="radio" aria-checked={appearanceMode === id} className={appearanceMode === id ? "selected" : ""} onClick={() => setAppearanceMode(id)}>
                    <Icon size={13} /> {label}
                  </button>
                ))}
              </div>
            </div>

            </div>
            <div className="appearance-section appearance-palettes">
            <div className="appearance-section-heading"><div><span className="eyebrow">MAKE IT YOURS</span><h3>Atmosphere</h3></div><span>Choose a palette for the entire app</span></div>
            <p className="settings-hint">Choosing an atmosphere also selects its light or dark mode and matching accent. You can customize the accent afterwards.</p>
            {(["dark", "light"] as const).map((paletteMode) => (
              <div key={paletteMode} className="appearance-palette-group">
                <div className="appearance-palette-heading">
                  <span className="eyebrow">{paletteMode === "dark" ? "DARK ATMOSPHERES" : "LIGHT ATMOSPHERES"}</span>
                  <small style={{ color: "var(--text-3)", fontSize: 10 }}>{paletteMode === "dark" ? "Deep, low-glare tones" : "Bright, high-clarity surfaces"}</small>
                </div>
                <div className="theme-options">
                  {themes.filter((t) => t.mode === paletteMode).map((t) => (
                    <button
                      key={t.id}
                      className={`theme-choice ${theme === t.id ? "chosen" : ""}`}
                      aria-pressed={theme === t.id}
                      onClick={() => { setTheme(t.id); setAppearanceMode(t.mode); }}
                    >
                      {theme === t.id && (
                        <motion.span
                          layoutId="theme-check"
                          className="theme-check"
                          transition={{ type: "spring", stiffness: 500, damping: 32 }}
                        >
                          <Check size={12} strokeWidth={3.2} />
                        </motion.span>
                      )}
                      <span className="theme-preview" style={{ background: t.swatches[0] }}>
                        <i style={{ background: t.swatches[1] }} />
                        <b style={{ background: t.swatches[2] }} />
                      </span>
                      <span className="theme-name">{t.name}</span>
                      <span className="theme-hint">{t.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            </div>
            <div className="appearance-section appearance-accent">
              <div className="appearance-section-heading"><div><span className="eyebrow">THE DETAILS</span><h3>Accent color</h3><p>Used for active tracks, primary actions and the EQ console.</p></div></div>
              <div className="appearance-swatches" role="group" aria-label="Accent color">
                {ALL_ACCENTS.map((c) => (
                  <button
                    key={c}
                    aria-label={`Accent ${c}`}
                    aria-pressed={accent === c}
                    className={`accent-swatch ${accent === c ? "chosen" : ""}`}
                    style={{ background: `linear-gradient(150deg, ${c}, color-mix(in srgb, ${c} 62%, #000))`, color: c }}
                    onClick={() => setAccent(c)}
                  >
                    {accent === c && <Check size={15} color="#101014" strokeWidth={3.2} />}
                  </button>
                ))}
              </div>
            </div>

            <div className="appearance-section appearance-materials">
              <div className="appearance-section-heading"><div><span className="eyebrow">THE FINISH</span><h3>Surface material</h3>
                <p>
                  {powerMode === "power-saver"
                    ? "Power Saving simplifies effects; your selected material is kept."
                    : powerMode === "balanced" ? "Theme-aware finishes with reduced blur for better performance." : "Preview the finishes used on panels and cards in your current theme."}
                </p>
              </div></div>
              <div className="material-grid">
                {surfaceMaterials.map((m) => (
                  <button
                    key={m.id}
                    className={`theme-choice ${surfaceMaterial === m.id ? "chosen" : ""}`}
                    aria-pressed={surfaceMaterial === m.id}
                    onClick={() => setSurfaceMaterial(m.id)}
                  >
                    {surfaceMaterial === m.id && (
                      <motion.span
                        layoutId="material-check"
                        className="theme-check"
                        transition={{ type: "spring", stiffness: 500, damping: 32 }}
                      >
                        <Check size={12} strokeWidth={3.2} />
                      </motion.span>
                    )}
                    <span className={`material-thumb material-${m.id}`} aria-hidden="true">
                      <span className="material-preview-sidebar"><i /><i /><i /></span>
                      <span className="material-preview-panel"><i /><b /><em /></span>
                    </span>
                    <span className="material-choice-title"><span className="theme-name">{m.name}</span>{surfaceMaterial === m.id && <span className="material-selected-label">Selected</span>}</span>
                    <span className="theme-hint">{m.detail}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* ---------- SOUND & PLAYBACK ---------- */}
          <section className="settings-group sound-settings" data-settings-section="sound">
            <div className="settings-group-title">
              <span className="eyebrow">LISTENING</span>
              <h2><span className="settings-group-icon"><AudioLines size={15} /></span> Sound &amp; playback</h2>
              <p>Personalize local playback, sound shaping and the live visualizer.</p>
            </div>
            <div className="settings-subpanel sound-equalizer"><div className="settings-subhead"><div><span className="eyebrow">TUNE YOUR SOUND</span><h3>Equalizer</h3><p>Shape the frequencies of your local and downloaded audio.</p></div><small>5 bands · −12 to +12 dB</small></div><EqPanel idSuffix="settings" /></div>
            <div className="sound-options-grid">
            <div className="settings-subpanel sound-options-panel"><div className="settings-subhead"><div><span className="eyebrow">MOTION &amp; GRAPHICS</span><h3>Visualizer</h3><p>Choose how your audio moves.</p></div></div>
            <p className="sound-profile-note">{powerMode === "power-saver" ? "Paused by Power Saving. Your choices are saved." : powerMode === "balanced" ? "Balanced limits rendering detail and frame rate." : "Full Effects uses your chosen visualizer settings."}</p>
            <SettingSelect title="Visualizer style" description="Choose how audio is displayed" value={viz} options={[...VISUALIZER_MODES]} onChange={setViz} />
            <SettingSelect title="Visualizer quality" description={powerMode === "power-saver" ? "Saved preference · visualizer paused in Power Saving" : powerMode === "balanced" && visualizerQuality === "high" ? "Saved preference · Balanced limits rendering detail" : "Controls visual detail and rendering work"} value={visualizerQuality} options={["efficient", "balanced", "high"]} onChange={(v) => setVisualizerQuality(v as "efficient" | "balanced" | "high")} />
            <div className="setting-row">
              <div className="label">
                <b>Refresh rate</b>
                <small>
                  Estimated display rate: {monitorHz} Hz. {fpsAboveMonitor ? "Your saved rate is capped by the estimated display rate. " : ""}{powerMode === "power-saver" ? "The visualizer is paused in Power Saving." : powerMode === "balanced" ? "Balanced also caps rendering at 60 fps." : "Actual frame rate may be lower."}
                </small>
              </div>
              <Select
                ariaLabel="Refresh rate"
                value={fpsAboveMonitor ? "limited" : String(visualizerFps)}
                onValueChange={(v) => { if (v !== "limited") setVisualizerFps(v === "auto" ? "auto" : (Number(v) as typeof visualizerFps)); }}
                options={[
                  { value: "auto", label: `Auto — estimated ${monitorHz} Hz` },
                  ...(fpsAboveMonitor ? [{ value: "limited", label: `Limited to ${monitorHz} fps` }] : []),
                  ...VISUALIZER_FPS.filter((rate) => rate <= monitorHz).map((rate) => ({ value: String(rate), label: `${rate} fps` })),
                ]}
              />
            </div>
            </div>
            <div className="settings-subpanel sound-options-panel"><div className="settings-subhead"><div><span className="eyebrow">YOUR LISTENING</span><h3>Playback</h3><p>Adjust how recordings sound and transition.</p></div></div>
            <p className="sound-profile-note">Your playback preferences are saved on this device.</p>
            <SettingRange title="Volume" value={Math.round(volume)} min={0} max={100} onChange={(v) => setVolume(Math.round(v))} suffix="%" />
            <SettingSelect title="Playback speed" description="Change the speed of playback" value={`${speed}×`} options={["0.25×", "0.5×", "0.75×", "0.8×", "1×", "1.1×", "1.25×", "1.5×", "1.75×", "2×"]} onChange={(v) => setSpeed(Number(v.replace("×", "")))} />
            <div className="setting-row" style={{ borderBottom: 0 }}>
              <div className="label"><b>Crossfade</b><small>Smooth equal-power audio crossfade between consecutive recordings</small></div>
              <Switch
                aria-label="Crossfade"
                checked={crossfade.enabled}
                onCheckedChange={(v) => setCrossfade({ ...crossfade, enabled: v })}
              />
            </div>
            {crossfade.enabled && (
              <SettingRange title="Crossfade seconds" value={crossfade.seconds} min={1} max={12} onChange={(v) => setCrossfade({ ...crossfade, seconds: Math.round(v) })} suffix="s" />
            )}
            </div>
            </div>
          </section>

          {/* ---------- ACCOUNT & LANGUAGE ---------- */}
          <section className="settings-group account-language-settings" data-settings-section="account">
            <div className="settings-group-title">
              <span className="eyebrow">ACCOUNT &amp; LANGUAGE</span>
              <h2><span className="settings-group-icon"><CircleUserRound size={15} /></span> Your IslamicLib account</h2>
              <p>Sign in to stream the catalog, save downloads and manage your desktop backup.</p>
            </div>
            <div className="account-language-grid">
              <div className="settings-subpanel account-settings-panel"><div className="settings-subhead"><div><span className="eyebrow">YOUR ACCOUNT</span><h3>Account connection</h3></div></div><AccountSettingsRow /></div>
              <div className="settings-subpanel language-settings-panel"><div className="settings-subhead"><div><span className="eyebrow">INTERFACE</span><h3>Language &amp; direction</h3></div></div><LanguageSettingsRow /></div>
            </div>
          </section>

          {/* ---------- PRAYER ALERTS ---------- */}
          <section className="settings-group prayer-alert-settings-section" data-settings-section="worship">
            <div className="settings-group-title">
              <span className="eyebrow">WORSHIP</span>
              <h2><span className="settings-group-icon"><MoonStar size={15} /></span> Prayer alerts</h2>
              <p>Prayer reminders use your saved location and calculation settings while the app is open.</p>
            </div>
            <div className="settings-subpanel prayer-alert-panel"><div className="settings-subhead"><div><span className="eyebrow">ON THIS DEVICE</span><h3>Prayer-time notifications</h3></div></div><PrayerAlertRow /></div>
          </section>

          {/* ---------- LOCAL LIBRARY ---------- */}
          <section className="settings-group local-settings" data-settings-section="local">
            <div className="settings-group-title">
              <span className="eyebrow">PRIVATE BY DESIGN</span>
              <h2><span className="settings-group-icon"><HardDrive size={15} /></span> Local library</h2>
              <p>Your own files stay on this device. Online streaming, downloads and sync only happen through your IslamicLib account.</p>
            </div>
            <div className="settings-subpanel settings-local-panel"><div className="settings-subhead"><div><span className="eyebrow">ON THIS DEVICE</span><h3>Library overview</h3><p>A snapshot of your local sources and saved downloads.</p></div><span className="local-device-badge">{isNativeDesktop ? "DESKTOP LIBRARY" : "BROWSER PREVIEW"}</span></div>
              <div className="settings-local-stats"><div><b>{localTracks.filter((track) => !track.source || track.source === "local").length}</b><span>local recordings</span></div><div><b>{folders.length}</b><span>folders</span></div><div><b>{importedFiles.length}</b><span>imported files</span></div><div><b>{Object.keys(downloads).length}</b><span>downloads</span></div></div>
              <div className="local-storage-note"><HardDrive size={16} aria-hidden="true" /><p>{isNativeDesktop ? "Removing a source from the library does not delete its files from disk." : "Browser-selected audio is available for this session. Folder scanning requires the desktop app."}</p></div>
              <div className="local-settings-actions">
                <div className="local-settings-action"><span className="local-action-icon"><FolderPlus size={18} aria-hidden="true" /></span><div><b>Folders &amp; files</b><p>Manage your local audio sources.</p><Button size="sm" variant="ghost" onClick={() => setPage("folders")}>Folders &amp; files</Button></div></div>
                <div className="local-settings-action"><span className="local-action-icon"><HardDrive size={18} aria-hidden="true" /></span><div><b>Downloads</b><p>View audio saved for offline listening.</p><Button size="sm" variant="ghost" onClick={() => setPage("downloads")}>Downloads</Button></div></div>
              </div>
            </div>
          </section>

          <div className="settings-foot settings-restore-card">
            <span className="settings-restore-copy">
              <span className="eyebrow">APPEARANCE &amp; SOUND</span>
              <b>Restore IslamicLib defaults</b>
              <small>Atmosphere, power profile, accent, material, visualizer, speed, volume, EQ and crossfade return to shipped defaults. Your library, favorites, downloads and account are untouched.</small>
            </span>
            {confirmReset ? <div className="settings-reset-confirm" role="group" aria-label="Confirm settings reset"><span>Restore appearance and sound defaults?</span><Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>Cancel</Button><Button size="sm" onClick={resetAppearanceAndSound}>Restore defaults</Button></div> : <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> Reset defaults</Button>}
          </div>
        </div>
      </div>
    </>
  );
}

function SettingSelect({ title, description = "Saved on this device", value, options, onChange }: { title: string; description?: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="setting-row">
      <div className="label"><b>{title}</b><small>{description}</small></div>
      <Select value={value} onValueChange={onChange} options={options} ariaLabel={title} />
    </div>
  );
}

function SettingRange({ title, value, min, max, onChange, suffix }: { title: string; value: number; min: number; max: number; onChange: (v: number) => void; suffix: string }) {
  return (
    <div className="setting-row">
      <div className="label"><b>{title}</b><small>{title === "Volume" ? "Current player volume · saved on this device" : "Duration of the transition between recordings"}</small></div>
      <div className="range-wrap" data-hearing-volume={title === "Volume" ? "settings" : undefined}>
        {title === "Volume" && <HearingVolumeIcon volume={value} />}
        <Slider
          aria-label={title}
          value={[value]}
          min={min}
          max={max}
          step={1}
          onValueChange={(v) => onChange(Math.round(v[0]!))}
          className="w-36"
        />
        <b className="range-value">{Math.round(value)}{suffix}</b>
      </div>
    </div>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <div className="empty-glyph"><Disc3 size={24} /></div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}

export function Pages({ onImportFolder }: { onImportFolder: () => void }) {
  const page = usePlayer((state) => state.page);
  return (
    <div>
      {page === "home" ? (
        <Home onImportFolder={onImportFolder} />
      ) : page === "library" ? (
        <LibraryPage onImportFolder={onImportFolder} />
      ) : page === "albums" ? (
        <AlbumsPage />
      ) : page === "reciters" ? (
        <RecitersPage />
      ) : page === "playlists" ? (
        <PlaylistsPage />
      ) : page === "favorites" ? (
        <FavoritesPage />
      ) : page === "recent" ? (
        <RecentPage />
      ) : page === "queue" ? (
        <QueuePage />
      ) : page === "folders" ? (
        <FoldersPage onImportFolder={onImportFolder} />
      ) : page === "stats" ? (
        <Suspense fallback={null}>
          <StatsPage />
        </Suspense>
      ) : page === "online" ? (
        <Suspense fallback={null}>
          <OnlinePage />
        </Suspense>
      ) : page === "quran" ? (
        <Suspense fallback={null}>
          <QuranPage />
        </Suspense>
      ) : page === "worship" ? (
        <Suspense fallback={null}>
          <WorshipPage />
        </Suspense>
      ) : page === "downloads" ? (
        <Suspense fallback={null}>
          <DownloadsPage />
        </Suspense>
      ) : page === "account" ? (
        <Suspense fallback={null}>
          <AccountPage />
        </Suspense>
      ) : (
        <SettingsPage />
      )}
    </div>
  );
}
