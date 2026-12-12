import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  AudioLines,
  BatteryCharging,
  BookOpen,
  Briefcase,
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
  Grid2X2,
  HardDrive,
  Heart,
  Library,
  List,
  ListChecks,
  ListOrdered,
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
  Shuffle,
  ListMusic as ContextIcon,
  Sun,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { motion } from "framer-motion";
import gsap from "gsap";
import { isOfflineTrack, offlineTracks, resolveTrackRefs } from "../lib/library";
import { usePlayer } from "../stores/player";
import { Modal } from "../components/ui/modal";
import type { PageId, PowerMode, Track } from "../types";
import { themes, surfaceMaterials } from "../lib/themes";
import { VISUALIZER_MODES, VISUALIZER_FPS } from "../lib/visualizer";
import { useMonitorRefreshRate } from "../lib/refreshRate";
import { TrackCard, TrackList } from "../components/Media";
import { Artwork, ArtworkPlaceholder } from "../components/Artwork";
import { Card3D } from "../components/ui/3d-card";
import { Spotlight } from "../components/ui/spotlight";
import { BackgroundBeams } from "../components/ui/background-beams";
import { MagneticButton } from "../components/ui/magnetic-button";
import { Button } from "../components/ui/button";
import { Switch } from "../components/ui/switch";
import { EqPanel } from "../components/EqPanel";
import { UpdateChecker } from "../components/UpdateChecker";
import { Slider } from "../components/ui/slider";
import { Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { Avatar } from "../components/Avatar";
import { isNativeDesktop } from "../services/adapters";
import { notify } from "../services/api";
import { openExternal } from "../lib/openExternal";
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
    recentIds = usePlayer((s) => s.recentIds),
    playlists = usePlayer((s) => s.playlists),
    snapshots = usePlayer((s) => s.trackSnapshots),
    powerMode = usePlayer((s) => s.powerMode),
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
      <>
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
                    : "Connect a local music folder in the installed IslamicLib desktop player. Your files stay on this device.")}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                className="btn btn-primary"
                disabled={loading || !isNativeDesktop}
                onClick={onImportFolder}
                title={
                  isNativeDesktop
                    ? "Choose a local music folder"
                    : "Install the desktop player to scan local folders"
                }
              >
                <FolderPlus size={16} />
                {isNativeDesktop ? "Choose your music folder" : "Desktop app required"}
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
      </>
    );
  }

  const spotlight = recentTracks[0] ?? available[0]!;
  const shuffleAll = () => {
    const ordered = [...available].sort(() => Math.random() - 0.5);
    if (!ordered.length) return;
    play(ordered[0]!.id, ordered.map((t) => t.id));
  };

  return (
    <>
      <Heading page="home">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button variant="ghost" onClick={onImportFolder} disabled={!isNativeDesktop}>
            <FolderPlus size={15} /> Add folder
          </Button>
          <Button variant="ghost" onClick={() => setPage("library")}>
            <Library size={15} /> Browse all ({available.length})
          </Button>
        </div>
      </Heading>

      {/* Listening Room Quick Stats & Instant Filter Strip */}
      <div className="listening-room-strip">
        <div className="room-stat-pills">
          <button type="button" className="room-stat-pill" onClick={() => setPage("library")}>
            <Library size={14} />
            <b>{available.length}</b>
            <span>Recordings</span>
          </button>
          <button type="button" className="room-stat-pill" onClick={() => setPage("favorites")}>
            <Heart size={14} />
            <b>{favorites.length}</b>
            <span>Favorites</span>
          </button>
          <button type="button" className="room-stat-pill" onClick={() => setPage("playlists")}>
            <Music2 size={14} />
            <b>{playlists.length}</b>
            <span>Playlists</span>
          </button>
          <button type="button" className="room-stat-pill" onClick={() => setPage("queue")}>
            <ListOrdered size={14} />
            <b>{usePlayer.getState().queue.length}</b>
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
            {powerMode !== "power-saver" && <Spotlight fill="var(--accent)" />}
            {powerMode === "performance" && <BackgroundBeams />}
            <div className="hero-now-text">
              <span className="eyebrow">
                <ContextIcon size={13} /> FEATURED IN YOUR ROOM
              </span>
              <h2>
                Made for <em>stillness.</em>
              </h2>
              <p>
                <strong>{spotlight.title}</strong> · {spotlight.reciter}
                {spotlight.album ? ` — ${spotlight.album}` : ""}
              </p>
              <div className="hero-now-actions">
                <MagneticButton className="btn btn-primary" onClick={() => play(spotlight.id)}>
                  <Play size={15} fill="currentColor" /> Play featured
                </MagneticButton>
                <button type="button" className="btn btn-ghost" onClick={shuffleAll}>
                  <Shuffle size={15} /> Shuffle room ({available.length})
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setPage("online")}>
                  <Globe size={15} /> Online catalog
                </button>
              </div>
            </div>
            <div className="hero-now-art">
              <Artwork track={spotlight} size="large" />
            </div>
          </section>

          {recentTracks.length > 0 && (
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
                {recentTracks.map((t) => (
                  <TrackCard key={`recent-${t.id}`} track={t} order={recentTracks.map((x) => x.id)} />
                ))}
              </div>
            </section>
          )}

          <section className="section">
            <div className="section-head">
              <div>
                <span className="eyebrow">YOUR COLLECTION</span>
                <h2>All recordings</h2>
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
              {available.slice(0, 8).map((t) =>
                powerMode === "power-saver" ? (
                  <TrackCard key={t.id} track={t} order={available.slice(0, 8).map((x) => x.id)} />
                ) : (
                  <Card3D key={t.id} className="h-full">
                    <TrackCard track={t} order={available.slice(0, 8).map((x) => x.id)} />
                  </Card3D>
                ),
              )}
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

          <div
            className="stats-two-col"
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginTop: 8 }}
          >
            <section className="stats-panel">
              <span className="eyebrow">LOCAL-FIRST AUDIO</span>
              <h3 style={{ fontSize: 15, fontWeight: 620, margin: "8px 0 6px" }}>
                Your files remain in their original folders.
              </h3>
              <p style={{ fontSize: 12, color: "var(--text-2)" }}>
                This player reads supported metadata and streams files locally. You can also remove any individual recording from your library at any time.
              </p>
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setPage("folders")}>
                  Manage folders &amp; files <ArrowUpRight size={14} />
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => setPage("settings")}>
                  Settings <ArrowUpRight size={14} />
                </button>
              </div>
            </section>
            <section className="stats-panel">
              <span className="eyebrow">QUICK ACCESS</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ justifyContent: "space-between" }}
                  onClick={() => setPage("favorites")}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Heart size={15} /> Your favorites
                  </span>
                  <span style={{ color: "var(--text-3)", fontSize: 11 }}>
                    {favorites.length} saved
                  </span>
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ justifyContent: "space-between" }}
                  onClick={() => setPage("reciters")}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Mic2 size={15} /> Reciters
                  </span>
                  <span style={{ color: "var(--text-3)", fontSize: 11 }}>
                    {new Set(available.map((t) => t.reciter)).size} voices
                  </span>
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ justifyContent: "space-between" }}
                  onClick={() => setPage("playlists")}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Music2 size={15} /> Playlists
                  </span>
                  <span style={{ color: "var(--text-3)", fontSize: 11 }}>
                    {playlists.length} collections
                  </span>
                </button>
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}

function LibraryPage() {
  const [view, setView] = useState<"list" | "grid">("list");
  const [sort, setSort] = useState("title");
  const query = usePlayer((s) => s.query),
    setQuery = usePlayer((s) => s.setQuery),
    allTracks = usePlayer((s) => s.tracks),
    selection = usePlayer((s) => s.selection),
    selectAllIds = usePlayer((s) => s.selectAllIds),
    clearSelection = usePlayer((s) => s.clearSelection),
    loading = usePlayer((s) => s.libraryLoading);
  const tracks = useMemo(() => offlineTracks(allTracks), [allTracks]);
  const items = useMemo(
    () =>
      tracks
        .filter((t) => matchesTrackQuery(t, query))
        .sort((a, b) =>
          sort === "reciter"
            ? a.reciter.localeCompare(b.reciter)
            : sort === "album"
              ? (a.album || "").localeCompare(b.album || "")
              : sort === "length"
                ? a.duration - b.duration
                : a.title.localeCompare(b.title),
        ),
    [sort, query, tracks],
  );
  const itemIds = useMemo(() => items.map((t) => t.id), [items]);
  const allSelected = itemIds.length > 0 && itemIds.every((id) => selection.includes(id));

  return (
    <>
      <Heading page="library">
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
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
          >
            <ListChecks size={14} /> {allSelected ? "Deselect all" : "Select all"}
          </button>
          <button
            className="icon-btn"
            style={view === "list" ? { background: "var(--surface-2)", color: "var(--text)" } : {}}
            onClick={() => setView("list")}
            aria-label="List view"
          >
            <List size={16} />
          </button>
          <button
            className="icon-btn"
            style={view === "grid" ? { background: "var(--surface-2)", color: "var(--text)" } : {}}
            onClick={() => setView("grid")}
            aria-label="Grid view"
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
          value={sort}
          onValueChange={setSort}
          options={[
            { value: "title", label: "Sort: Title" },
            { value: "reciter", label: "Sort: Reciter" },
            { value: "album", label: "Sort: Album" },
            { value: "length", label: "Sort: Duration" },
          ]}
          ariaLabel="Sort recordings"
        />
      </div>
      {loading ? (
        <div className="empty-state"><p>Reading your library…</p></div>
      ) : view === "list" ? (
        <TrackList items={items} />
      ) : (
        <div className="card-grid" data-selectable-track-ids={itemIds.join(",")}>
          {items.map((t) => (
            <TrackCard key={t.id} track={t} order={itemIds} />
          ))}
        </div>
      )}
      {items.length === 0 && !loading && (
        <Empty
          title={query ? "Nothing found" : "Your library is empty"}
          text={query ? "Try a different title, reciter, or album." : "Add a local folder to index your audio files."}
        />
      )}
    </>
  );
}

function AlbumsPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [albumQuery, setAlbumQuery] = useState("");
  const storeTracks = usePlayer((s) => s.tracks),
    tracks = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  useEffect(() => {
    const intent = usePlayer.getState().pageIntent;
    if (intent?.kind === "album" && intent.value) {
      setSelected(intent.value);
    }
    if (intent) usePlayer.getState().setPageIntent(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const albums = useMemo(() => [...new Set(tracks.map((t) => t.album).filter(Boolean))], [tracks]);
  const filteredAlbums = useMemo(
    () =>
      albums.filter((album) => {
        if (!albumQuery.trim()) return true;
        const list = tracks.filter((t) => t.album === album);
        return matchesSearchQuery(
          [album, ...list.map((t) => `${t.title} ${t.reciter}`)],
          albumQuery,
        );
      }),
    [albums, tracks, albumQuery],
  );

  if (selected) {
    const allItems = tracks.filter((t) => t.album === selected);
    const items = albumQuery.trim()
      ? allItems.filter((t) => matchesTrackQuery(t, albumQuery))
      : allItems;
    const first = allItems[0];
    if (!first) {
      return (
        <>
          <Heading page="albums">
            <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>
              <ArrowLeft size={14} /> All albums
            </button>
          </Heading>
          <Empty title="No recordings in this album" text="Add a local music folder to refresh your album list." />
        </>
      );
    }
    return (
      <>
        <Heading page="albums">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setSelected(null);
              setAlbumQuery("");
            }}
          >
            <ArrowLeft size={14} /> All albums
          </button>
        </Heading>
        <div className="hero-now" style={{ gridTemplateColumns: "auto 1fr", alignItems: "center" }}>
          <div className="hero-now-art" style={{ width: 120, height: 120 }}>
            <Artwork track={first} />
          </div>
          <div className="hero-now-text">
            <span className="eyebrow">ALBUM · {first.year || "YEAR NOT TAGGED"}</span>
            <h2 style={{ fontSize: 26 }}>{selected}</h2>
            <p>{first.reciter} · {allItems.length} recordings</p>
            <div className="hero-now-actions">
              <button className="btn btn-primary" onClick={() => usePlayer.getState().play(first.id, allItems.map(t => t.id))}>
                <Play size={15} fill="currentColor" /> Play album
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  const ordered = [...allItems].sort(() => Math.random() - 0.5);
                  usePlayer.getState().play(ordered[0]!.id, ordered.map((t) => t.id));
                }}
              >
                <Shuffle size={15} /> Shuffle
              </button>
            </div>
          </div>
        </div>
        <div className="toolbar">
          <InstantSearchBar
            value={albumQuery}
            onChange={setAlbumQuery}
            placeholder={`Search inside ${selected}…`}
            countLabel={`${items.length} of ${allItems.length}`}
          />
        </div>
        <TrackList items={items} />
      </>
    );
  }
  return (
    <>
      <Heading page="albums" />
      {albums.length > 0 && (
        <div className="toolbar">
          <InstantSearchBar
            value={albumQuery}
            onChange={setAlbumQuery}
            placeholder="Search albums by title, reciter, or track…"
            countLabel={`${filteredAlbums.length} albums`}
          />
        </div>
      )}
      {filteredAlbums.length === 0 ? (
        <Empty
          title={albumQuery ? "No matching albums" : "No albums yet"}
          text={albumQuery ? "Try a different album or reciter name." : "Add a local music folder to discover album tags."}
        />
      ) : (
        <div className="tile-grid">
          {filteredAlbums.map((album) => {
            const list = tracks.filter((t) => t.album === album),
              t = list[0]!;
            return (
              <button
                className="tile"
                key={album}
                onClick={() => {
                  setSelected(album);
                  setAlbumQuery("");
                }}
              >
                <div className="tile-cover">
                  <Artwork track={t} />
                  <div className="tile-play"><span><ArrowUpRight size={18} /></span></div>
                </div>
                <div className="tile-name">{album}</div>
                <div className="tile-sub">{t.reciter} · {list.length} tracks</div>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function RecitersPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [reciterQuery, setReciterQuery] = useState("");
  const storeTracks = usePlayer((s) => s.tracks),
    tracks = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  useEffect(() => {
    const intent = usePlayer.getState().pageIntent;
    if (intent?.kind === "reciter" && intent.value) {
      setSelected(intent.value);
    }
    if (intent) usePlayer.getState().setPageIntent(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const names = useMemo(() => [...new Set(tracks.map((t) => t.reciter).filter(Boolean))], [tracks]);
  const filteredNames = useMemo(
    () =>
      names.filter((name) => {
        if (!reciterQuery.trim()) return true;
        const list = tracks.filter((t) => t.reciter === name);
        return matchesSearchQuery([name, ...list.map((t) => `${t.title} ${t.album}`)], reciterQuery);
      }),
    [names, tracks, reciterQuery],
  );

  if (selected) {
    const allItems = tracks.filter((t) => t.reciter === selected);
    const items = reciterQuery.trim()
      ? allItems.filter((t) => matchesTrackQuery(t, reciterQuery))
      : allItems;
    if (allItems.length === 0) {
      return (
        <>
          <Heading page="reciters">
            <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>
              <ArrowLeft size={14} /> All reciters
            </button>
          </Heading>
          <Empty title="No recordings for this artist" text="Rescan your music folders to refresh artist tags." />
        </>
      );
    }
    return (
      <>
        <Heading page="reciters">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setSelected(null);
              setReciterQuery("");
            }}
          >
            <ArrowLeft size={14} /> All reciters
          </button>
        </Heading>
        <div className="hero-now" style={{ gridTemplateColumns: "auto 1fr", alignItems: "center" }}>
          <div className="hero-now-art" style={{ width: 110, height: 110, background: "var(--surface-2)", display: "grid", placeItems: "center", borderRadius: 22, color: "var(--accent)" }}>
            <Mic2 size={40} />
          </div>
          <div className="hero-now-text">
            <span className="eyebrow">ARTIST TAG FROM YOUR FILES</span>
            <h2 style={{ fontSize: 26 }}>{selected}</h2>
            <p>{allItems.length} recordings in your local library.</p>
            <div className="hero-now-actions">
              <button className="btn btn-primary" onClick={() => usePlayer.getState().play(allItems[0]!.id, allItems.map(t => t.id))}>
                <Play size={15} fill="currentColor" /> Play collection
              </button>
            </div>
          </div>
        </div>
        <div className="toolbar">
          <InstantSearchBar
            value={reciterQuery}
            onChange={setReciterQuery}
            placeholder={`Filter recordings by ${selected}…`}
            countLabel={`${items.length} of ${allItems.length}`}
          />
        </div>
        <TrackList items={items} />
      </>
    );
  }
  return (
    <>
      <Heading page="reciters" />
      {names.length > 0 && (
        <div className="toolbar">
          <InstantSearchBar
            value={reciterQuery}
            onChange={setReciterQuery}
            placeholder="Search reciters and artists…"
            countLabel={`${filteredNames.length} reciters`}
          />
        </div>
      )}
      {filteredNames.length === 0 ? (
        <Empty
          title={reciterQuery ? "No matching reciters" : "No artists yet"}
          text={reciterQuery ? "Try a different name or track title." : "Add a local music folder to discover artist tags."}
        />
      ) : (
        <div className="tile-grid">
          {filteredNames.map((name, i) => {
            const list = tracks.filter((t) => t.reciter === name);
            return (
              <button
                className="tile"
                key={name}
                onClick={() => {
                  setSelected(name);
                  setReciterQuery("");
                }}
              >
                <div className={`reciter-portrait portrait-${i % 8}`}>
                  <span>{name.split(" ").at(-1)?.[0]}</span>
                  <i />
                </div>
                <div className="tile-name">{name}</div>
                <div className="tile-sub">{list.length} recordings · {[...new Set(list.map((t) => t.album))].length} albums</div>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function PlaylistsPage() {
  const playlists = usePlayer((s) => s.playlists),
    create = usePlayer((s) => s.createPlaylist),
    rename = usePlayer((s) => s.renamePlaylist),
    remove = usePlayer((s) => s.removePlaylist),
    add = usePlayer((s) => s.addToPlaylist),
    removeTrack = usePlayer((s) => s.removeFromPlaylist);
  const [name, setName] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [playlistTrackQuery, setPlaylistTrackQuery] = useState("");
  const [libraryPickerQuery, setLibraryPickerQuery] = useState("");
  const [playlistOverviewQuery, setPlaylistOverviewQuery] = useState("");

  const storeTracks = usePlayer((s) => s.tracks),
    library = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  const snapshots = usePlayer((s) => s.trackSnapshots);
  const tracks = storeTracks; // curated playlist contents may hold online ids
  const selected = playlists.find((p) => p.id === active);
  const activeTracks = useMemo(
    () => (selected ? resolveTrackRefs(selected.ids, tracks, snapshots) : []),
    [selected, tracks, snapshots],
  );
  const filteredActiveTracks = useMemo(
    () =>
      playlistTrackQuery.trim()
        ? activeTracks.filter((t) => matchesTrackQuery(t, playlistTrackQuery))
        : activeTracks,
    [activeTracks, playlistTrackQuery],
  );
  const addableLibraryTracks = useMemo(() => {
    const base = selected
      ? library.filter((t) => !selected.ids.includes(t.id))
      : library;
    if (!libraryPickerQuery.trim()) return base.slice(0, 25);
    return base.filter((t) => matchesTrackQuery(t, libraryPickerQuery));
  }, [library, selected, libraryPickerQuery]);

  const filteredPlaylists = useMemo(
    () =>
      playlistOverviewQuery.trim()
        ? playlists.filter((p) => matchesSearchQuery([p.name], playlistOverviewQuery))
        : playlists,
    [playlists, playlistOverviewQuery],
  );

  const addFirst = selected?.id ?? playlists[0]?.id;

  if (selected) {
    return (
      <>
        <Heading page="playlists">
          <div className="page-head-actions">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setActive(null);
                setPlaylistTrackQuery("");
                setLibraryPickerQuery("");
              }}
            >
              <ArrowLeft size={14} /> Playlists
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                const renamed = window.prompt("Rename playlist", selected.name);
                if (renamed?.trim()) rename(selected.id, renamed.trim());
              }}
            >
              Rename
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm(`Delete “${selected.name}”?`)) {
                  remove(selected.id);
                  setActive(null);
                }
              }}
            >
              Delete
            </button>
          </div>
        </Heading>
        <div className="hero-now" style={{ gridTemplateColumns: "auto 1fr", alignItems: "center" }}>
          <div className="hero-now-art" style={{ width: 110, height: 110 }}>
            {activeTracks[0] ? <Artwork track={activeTracks[0]} /> : <ArtworkPlaceholder />}
          </div>
          <div className="hero-now-text">
            <span className="eyebrow">YOUR COLLECTION · {activeTracks.length} RECORDINGS</span>
            <h2 style={{ fontSize: 26 }}>{selected.name}</h2>
            <p>Saved locally on this device.</p>
            <div className="hero-now-actions">
              <button
                className="btn btn-primary"
                disabled={!activeTracks.length}
                onClick={() => activeTracks[0] && usePlayer.getState().play(activeTracks[0].id, activeTracks.map(t => t.id))}
              >
                <Play size={15} fill="currentColor" /> Play playlist
              </button>
            </div>
          </div>
        </div>

        {activeTracks.length > 0 && (
          <div className="toolbar">
            <InstantSearchBar
              value={playlistTrackQuery}
              onChange={setPlaylistTrackQuery}
              placeholder={`Search recordings inside “${selected.name}”…`}
              countLabel={`${filteredActiveTracks.length} of ${activeTracks.length}`}
            />
          </div>
        )}

        {filteredActiveTracks.length ? (
          <TrackList items={filteredActiveTracks} playbackContext={activeTracks.map(t => t.id)} onRemove={(t) => removeTrack(selected.id, t.id)} />
        ) : (
          <Empty
            title={playlistTrackQuery ? "No matching tracks in playlist" : "A fresh playlist"}
            text={
              playlistTrackQuery
                ? "Try a different keyword or search below to add recordings from your library."
                : "Search and add recordings from your library below."
            }
          />
        )}

        {library.length > 0 && (
          <section className="section" style={{ marginTop: 26 }}>
            <div className="section-head">
              <div>
                <span className="eyebrow">ADD TO THIS PLAYLIST</span>
                <h2>Library recordings</h2>
              </div>
            </div>
            <div className="toolbar">
              <InstantSearchBar
                value={libraryPickerQuery}
                onChange={setLibraryPickerQuery}
                placeholder="Search your library by title, reciter, or album to add to this playlist…"
                countLabel={`${addableLibraryTracks.length} shown`}
              />
            </div>
            {addableLibraryTracks.length > 0 ? (
              <TrackList
                items={addableLibraryTracks}
                onAdd={(t) => {
                  add(selected.id, t.id);
                  notify(`Added “${t.title}” to ${selected.name}`);
                }}
              />
            ) : (
              <Empty
                title="No matching library recordings"
                text="All matching recordings are already in this playlist, or try another search term."
              />
            )}
          </section>
        )}
      </>
    );
  }

  return (
    <>
      <Heading page="playlists">
        <form
          className="new-playlist"
          style={{ display: "flex", gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) {
              create(name.trim());
              setName("");
            }
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name a new playlist"
            aria-label="New playlist name"
            className="min-w-[200px]"
          />
          <button className="btn btn-primary" type="submit">
            <Plus size={15} /> Create
          </button>
        </form>
      </Heading>

      {playlists.length > 1 && (
        <div className="toolbar">
          <InstantSearchBar
            value={playlistOverviewQuery}
            onChange={setPlaylistOverviewQuery}
            placeholder="Filter playlists by name…"
            countLabel={`${filteredPlaylists.length} playlists`}
          />
        </div>
      )}

      {filteredPlaylists.length === 0 ? (
        <Empty
          title={playlistOverviewQuery ? "No matching playlists" : "Create your first playlist"}
          text={
            playlistOverviewQuery
              ? "Try a different playlist name."
              : "Playlists are saved on this device. Add recordings after scanning a music folder."
          }
        />
      ) : (
        <div className="tile-grid">
          {filteredPlaylists.map((p) => {
            const track = p.ids[0]
              ? resolveTrackRefs([p.ids[0]], tracks, snapshots)[0]
              : undefined;
            return (
              <article className="tile" key={p.id} style={{ cursor: "pointer" }}>
                <div className="tile-cover" onClick={() => setActive(p.id)} role="button">
                  {track ? <Artwork track={track} /> : <ArtworkPlaceholder />}
                  <div className="tile-play"><span><ArrowUpRight size={18} /></span></div>
                </div>
                <div className="tile-name" onClick={() => setActive(p.id)} role="button">{p.name}</div>
                <div className="tile-sub">{p.ids.length} recordings · YOUR COLLECTION</div>
              </article>
            );
          })}
        </div>
      )}

      {library.length > 0 && (
        <section className="section" style={{ marginTop: 26 }}>
          <div className="section-head">
            <div>
              <span className="eyebrow">ADD SOMETHING TO A COLLECTION</span>
              <h2>Library recordings</h2>
            </div>
          </div>
          <div className="toolbar">
            <InstantSearchBar
              value={libraryPickerQuery}
              onChange={setLibraryPickerQuery}
              placeholder="Search your library to add recordings to a playlist…"
              countLabel={`${addableLibraryTracks.length} shown`}
            />
          </div>
          <TrackList
            items={addableLibraryTracks}
            onAdd={
              addFirst
                ? (t) => {
                    add(addFirst, t.id);
                    const plName = playlists.find((p) => p.id === addFirst)?.name ?? "playlist";
                    notify(`Added “${t.title}” to ${plName}`);
                  }
                : undefined
            }
          />
        </section>
      )}
    </>
  );
}

function SimpleCollection({ page }: { page: "favorites" | "recent" }) {
  const [collectionQuery, setCollectionQuery] = useState("");
  const ids =
    page === "favorites"
      ? usePlayer((s) => s.favorites)
      : usePlayer((s) => s.recentIds);
  const storeTracks = usePlayer((s) => s.tracks);
  const snapshots = usePlayer((s) => s.trackSnapshots);
  const allItems = useMemo(
    () => resolveTrackRefs(ids, storeTracks, snapshots).filter(isOfflineTrack),
    [ids, storeTracks, snapshots],
  );
  const items = useMemo(
    () =>
      collectionQuery.trim()
        ? allItems.filter((t) => matchesTrackQuery(t, collectionQuery))
        : allItems,
    [allItems, collectionQuery],
  );
  return (
    <>
      <Heading page={page}>
        {allItems.length > 0 && (
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                usePlayer.getState().play(allItems[0]!.id, allItems.map((t) => t.id));
              }}
            >
              <Play size={14} fill="currentColor" /> Play all
            </button>
          </div>
        )}
      </Heading>
      {allItems.length > 0 && (
        <div className="toolbar">
          <InstantSearchBar
            value={collectionQuery}
            onChange={setCollectionQuery}
            placeholder={`Search ${page === "favorites" ? "favorites" : "recently played"}…`}
            countLabel={`${items.length} of ${allItems.length}`}
          />
        </div>
      )}
      {items.length ? (
        <TrackList items={items} />
      ) : (
        <Empty
          title={
            collectionQuery
              ? "No matching recordings"
              : page === "favorites"
                ? "Nothing saved here yet"
                : "No listening history yet"
          }
          text={
            collectionQuery
              ? "Try a different title, reciter, or album."
              : page === "favorites"
                ? "Tap the heart beside a track to keep it close."
                : "Tracks you start playing will appear here."
          }
        />
      )}
    </>
  );
}

function QueuePage() {
  const queue = usePlayer((s) => s.queue);
  const tracks = usePlayer((s) => s.tracks);
  const snapshots = usePlayer((s) => s.trackSnapshots);
  const currentId = usePlayer((s) => s.currentId);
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

  const currentTrack = useMemo(
    () => resolvedQueue.find((item) => item.track.id === currentId)?.track ?? null,
    [resolvedQueue, currentId],
  );

  return (
    <>
      <Heading page="queue">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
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
        <div className="hero-now" style={{ gridTemplateColumns: "auto 1fr", alignItems: "center", marginBottom: 20 }}>
          <div className="hero-now-art" style={{ width: 96, height: 96 }}>
            <Artwork track={currentTrack} />
          </div>
          <div className="hero-now-text">
            <span className="eyebrow">NOW PLAYING</span>
            <h2 style={{ fontSize: 22 }}>{currentTrack.title}</h2>
            <p>
              {currentTrack.reciter}
              {currentTrack.album ? ` · ${currentTrack.album}` : ""} · {formatTime(currentTrack.duration)}
            </p>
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

      {visibleQueue.length === 0 ? (
        <Empty
          title={queueQuery ? "No matching tracks in queue" : "Your play queue is empty"}
          text={
            queueQuery
              ? "Try a different search term."
              : "Play any recording or click 'Add to queue' on tracks in your library or online catalog."
          }
        />
      ) : (
        <div className="list queue-page-list">
          <div className="list-head queue-page-head">
            <span>#</span>
            <span>Title</span>
            <span>Reciter</span>
            <span>Album</span>
            <span>Duration</span>
            <span style={{ textAlign: "right" }}>Queue Controls</span>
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
                <span className="row-index">
                  {isCurrent ? (
                    <span className="playing-bars">
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : (
                    <span className="row-number">{String(index + 1).padStart(2, "0")}</span>
                  )}
                </span>
                <div className="row-track">
                  <div className="mini-art">
                    <Artwork track={track} size="small" />
                  </div>
                  <div className="meta">
                    <b>{track.title}</b>
                    <small>{isCurrent ? "Now playing" : "Queued"}</small>
                  </div>
                </div>
                <span className="row-reciter">{track.reciter}</span>
                <span className="row-album">{track.album || "—"}</span>
                <span className="row-time">{formatTime(track.duration)}</span>
                <span
                  className="row-actions"
                  style={{ justifyContent: "flex-end" }}
                  onClick={(e) => e.stopPropagation()}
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
                    disabled={index === resolvedQueue.length - 1}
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
      <section className="section" style={{ marginTop: 28 }}>
        <div className="section-head">
          <div>
            <span className="eyebrow">SAVED QUEUES</span>
            <h2>Queue snapshots</h2>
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
                placeholder="Snapshot name…"
                className="w-[210px] shrink-0"
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Save size={14} /> Save current queue
              </button>
            </form>
          )}
        </div>
        {queueSnapshots.length === 0 ? (
          <p style={{ fontSize: 12, color: "var(--text-3)" }}>
            Save your current queue as a snapshot to restore it later with one click, or{" "}
            <button
              type="button"
              className="row-link-btn"
              onClick={() => setPage("library")}
              style={{ color: "var(--accent)" }}
            >
              browse your library
            </button>{" "}
            to add more tracks.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {queueSnapshots.map((snap) => (
              <div key={snap.at} className="stats-panel folder-row">
                <span className="folder-icon"><ListOrdered size={16} /></span>
                <span className="folder-path">
                  <b>{snap.name}</b> · <small style={{ color: "var(--text-3)" }}>{snap.ids.length} tracks</small>
                </span>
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
                  className="icon-btn folder-remove"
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
    </>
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
    <>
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
              and Insights are kept and will reappear if you add the folder again — downloads
              live with your account and are never affected.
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
          <button className="btn btn-ghost" disabled={loading || !isNativeDesktop} onClick={onImportFolder}>
            <FolderPlus size={15} /> {isNativeDesktop ? "Add folder" : "Desktop app required"}
          </button>
        </div>
      </Heading>
      {error && <div style={{ color: "var(--accent)", fontSize: 12, marginBottom: 12 }}>{error}</div>}
      <div className="stats-panel" style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, display: "grid", placeItems: "center", background: "var(--surface-2)", color: "var(--accent)" }}>
          <Music2 size={24} />
        </div>
        <div>
          <b style={{ fontSize: 14 }}>{isNativeDesktop ? "Local audio folders & imported files" : "Local folders"}</b>
          <p style={{ fontSize: 12, color: "var(--text-2)", marginTop: 2 }}>
            {isNativeDesktop
              ? "Folders and dragged-in audio files are indexed locally. You can remove any folder or individual audio file from the library without deleting files from your disk."
              : "Folder scanning is available in the installed IslamicLib desktop player. This browser view does not access your files."}
          </p>
          <span className="eyebrow" style={{ marginTop: 6 }}>
            {isNativeDesktop ? `${allTracks.length} TRACKS INDEXED` : "DESKTOP APP REQUIRED"}
          </span>
        </div>
      </div>

      {folders.length > 0 && (
        <section className="section" style={{ marginTop: 18 }}>
          <div className="section-head">
            <div>
              <span className="eyebrow">WATCHED DIRECTORIES</span>
              <h2>Indexed folders ({folders.length})</h2>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {folders.map((folder) => {
              const count = allTracks.filter((t) => isPathInside(folder, t.path)).length;
              return (
                <div key={folder} className="stats-panel folder-row">
                  <span className="folder-icon"><FolderPlus size={16} /></span>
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

      {addedFiles.length > 0 && (
        <section className="section" style={{ marginTop: 22 }}>
          <div className="section-head">
            <div>
              <span className="eyebrow">INDIVIDUAL AUDIO FILES</span>
              <h2>Directly imported files ({addedFiles.length})</h2>
            </div>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                const norms = new Set(addedFiles.map((p) => normalizePath(p).toLowerCase()));
                const ids = allTracks
                  .filter((t) => norms.has(normalizePath(t.path ?? t.id).toLowerCase()))
                  .map((t) => t.id);
                removeTracksFromLibrary(ids);
                setAddedFiles([]);
                notify("Removed all individually imported files from library");
              }}
            >
              <Trash2 size={14} /> Clear all imported files
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {addedFiles.map((filePath) => (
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

      {loading && <p style={{ color: "var(--text-3)", fontSize: 12, marginTop: 12 }}>Scanning folder metadata…</p>}
    </>
  );
}

function AccountSettingsRow() {
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const accountName = usePlayer((s) => s.accountName);
  const accountAvatar = usePlayer((s) => s.accountAvatar);
  const unread = usePlayer((s) => s.unreadNotifications);
  const setPage = usePlayer((s) => s.setPage);
  return (
    <div className="setting-row">
      <div className="label" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {signedInEmail && (
          <Avatar url={accountAvatar} name={accountName} email={signedInEmail} size={38} />
        )}
        <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <b>{signedInEmail ? (accountName || signedInEmail) : "Not signed in"}</b>
          <small>{signedInEmail ? `Signed in${unread ? ` · ${unread} unread notification${unread === 1 ? "" : "s"}` : ""}` : "Streaming and downloads need an account"}</small>
        </span>
      </div>
      <Button size="sm" variant="ghost" onClick={() => setPage("account")}>
        <CircleUserRound size={14} /> {signedInEmail ? "Manage account" : "Sign in"}
      </Button>
    </div>
  );
}

function LanguageSettingsRow() {
  const uiLanguage = usePlayer((s) => s.uiLanguage);
  const setUiLanguage = usePlayer((s) => s.setUiLanguage);
  return (
    <div className="setting-row">
      <div className="label"><b>App language</b><small>Interface language — Urdu and Arabic switch the layout to RTL</small></div>
      <div className="mode-switch" role="radiogroup" aria-label="Interface language">
        {([["en", "English"], ["ur", "اردو"], ["ar", "العربية"]] as const).map(([id, label]) => (
          <button key={id} role="radio" aria-checked={uiLanguage === id} className={uiLanguage === id ? "selected" : ""} onClick={() => setUiLanguage(id)}>{label}</button>
        ))}
      </div>
    </div>
  );
}

function PrayerAlertRow() {
  const prayerAlerts = usePlayer((s) => s.prayerAlerts);
  const setPrayerAlerts = usePlayer((s) => s.setPrayerAlerts);
  const setPage = usePlayer((s) => s.setPage);
  return (
    <>
      <div className="setting-row">
        <div className="label"><b>Prayer-time alerts</b><small>Notify when Fajr, Dhuhr, Asr, Maghrib or Isha enters</small></div>
        <Switch checked={prayerAlerts} onCheckedChange={(v) => setPrayerAlerts(v)} />
      </div>
      <div className="setting-row" style={{ borderBottom: 0 }}>
        <div className="label"><b>Place &amp; method</b><small>Choose your city, calculation method and Asr madhab</small></div>
        <Button size="sm" variant="ghost" onClick={() => setPage("worship")}>
          <MoonStar size={14} /> Open Worship
        </Button>
      </div>
    </>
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
  const setEqualizerDefault = () => setEqualizerPreset("Flat", [0, 0, 0, 0, 0]);
  const rootRef = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<SettingsSectionId>("about");

  // Detect monitor refresh rate and cap available FPS options to the monitor's max rate.
  const monitorHz = useMonitorRefreshRate();
  const cappedFpsOptions = useMemo(
    () => VISUALIZER_FPS.filter((rate) => rate <= monitorHz),
    [monitorHz],
  );

  useEffect(() => {
    if (typeof visualizerFps === "number" && visualizerFps > monitorHz) {
      setVisualizerFps("auto");
    }
  }, [visualizerFps, monitorHz, setVisualizerFps]);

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
      { rootMargin: "-15% 0px -60% 0px", threshold: 0 },
    );
    groups.forEach((group) => observer.observe(group));
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    if (
      powerMode === "power-saver" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".settings-group",
        { autoAlpha: 0, y: 24 },
        { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.09, ease: "power3.out", clearProps: "all" },
      );
    }, rootRef);
    return () => ctx.revert();
  }, [powerMode]);

  const jumpTo = (id: SettingsSectionId) =>
    document
      .querySelector(`[data-settings-section="${id}"]`)
      ?.scrollIntoView({ behavior: powerMode === "power-saver" ? "auto" : "smooth", block: "start" });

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
  };

  return (
    <>
      <Heading page="settings" />
      <div className="settings-shell" ref={rootRef}>
        <div className="settings-topbar" role="tablist" aria-label="Settings sections">
          <div className="settings-topbar-inner">
            {SETTINGS_SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                aria-selected={section === id}
                className={`settings-tab ${section === id ? "active" : ""}`}
                onClick={() => jumpTo(id)}
              >
                <Icon size={14} aria-hidden />
                <span>{label}</span>
                {section === id && <motion.span layoutId="settings-tab-underline" className="settings-tab-underline" />}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-stack">
          {/* ---------- ABOUT & CREDITS (AT TOP OF SETTINGS) ---------- */}
          <section className="settings-group" data-settings-section="about">
            <div className="settings-group-title">
              <span className="eyebrow">UPDATES &amp; CREDITS</span>
              <h2><span className="settings-group-icon"><BookOpen size={15} /></span> About &amp; updates</h2>
              <p>IslamicLib brings the website catalog, Qur&apos;an reader, worship tools and your local nasheed collection together in one calm listening room.</p>
            </div>
            <UpdateChecker />
            <div className="about-credit">
              <span className="overline">Coming soon</span>
              <p>Advanced video playback is planned for a future release. Video playback is not available yet.</p>
            </div>
            <div className="about-credit">
              <span className="overline">Built by</span>
              <div className="about-credit-row">
                <div className="about-credit-avatar" aria-hidden="true">MS</div>
                <div>
                  <div className="about-credit-name">Mohammad Shariq</div>
                  <a
                    className="about-credit-site"
                    href="https://shariqmohammad.vercel.app"
                    onClick={(e) => {
                      e.preventDefault();
                      openExternal("https://shariqmohammad.vercel.app");
                    }}
                  >
                    https://shariqmohammad.vercel.app
                  </a>
                </div>
              </div>
              <div className="chip-row">
                <a
                  className="filter-chip"
                  href="https://shariqmohammad.vercel.app"
                  onClick={(e) => {
                    e.preventDefault();
                    openExternal("https://shariqmohammad.vercel.app");
                  }}
                >
                  <Globe size={12} /> Website · shariqmohammad.vercel.app <ChevronRight size={12} />
                </a>
                <a
                  className="filter-chip"
                  href="https://github.com/ShariqYT"
                  onClick={(e) => {
                    e.preventDefault();
                    openExternal("https://github.com/ShariqYT");
                  }}
                >
                  <Code2 size={12} /> GitHub · github.com/ShariqYT <ChevronRight size={12} />
                </a>
                <a
                  className="filter-chip"
                  href="https://www.linkedin.com/in/mohd-shariq-sheikh/"
                  onClick={(e) => {
                    e.preventDefault();
                    openExternal("https://www.linkedin.com/in/mohd-shariq-sheikh/");
                  }}
                >
                  <Briefcase size={12} /> LinkedIn · mohd-shariq-sheikh <ChevronRight size={12} />
                </a>
              </div>
            </div>
          </section>

          {/* ---------- APPEARANCE & POWER ---------- */}
          <section className="settings-group" data-settings-section="appearance">
            <div className="settings-group-title">
              <span className="eyebrow">THE ROOM &amp; PERFORMANCE</span>
              <h2><span className="settings-group-icon"><Palette size={15} /></span> Appearance &amp; Power Options</h2>
              <p>Mode, power profile, atmosphere, accent and surface finish — saved on this device.</p>
            </div>

            <div className="setting-row">
              <div className="label">
                <b>Power &amp; graphics profile</b>
                <small>
                  Power Saving disables animations, drop-shadows, and audio visualizer, and replaces transparent acrylic blur with solid colors for low-end devices.
                </small>
              </div>
              <div className="mode-switch" role="radiogroup" aria-label="Power and graphics profile">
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

            <div className="setting-row">
              <div className="label"><b>Interface appearance</b><small>System follows your OS; light and dark pin one mode</small></div>
              <div className="mode-switch" role="radiogroup" aria-label="Interface appearance">
                {([["system", Monitor, "System"], ["light", Sun, "Light"], ["dark", Moon, "Dark"]] as const).map(([id, Icon, label]) => (
                  <button key={id} role="radio" aria-checked={appearanceMode === id} className={appearanceMode === id ? "selected" : ""} onClick={() => setAppearanceMode(id)}>
                    <Icon size={13} /> {label}
                  </button>
                ))}
              </div>
            </div>

            {(["dark", "light"] as const).map((paletteMode) => (
              <div key={paletteMode} style={{ marginTop: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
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

            <div className="setting-row" style={{ borderBottom: 0, marginTop: 18 }}>
              <div className="label"><b>Accent color</b><small>Active track, primary actions and the EQ console</small></div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", maxWidth: 280 }}>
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

            <div style={{ marginTop: 14 }}>
              <div className="label" style={{ marginBottom: 10 }}>
                <b>Surface material</b>
                <small>
                  {powerMode === "power-saver"
                    ? "Power Saving mode is active — transparent blur is replaced with solid opaque colors."
                    : "Finish used across panels, cards and the sidebar"}
                </small>
              </div>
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
                    <span className={`material-thumb material-${m.id}`} />
                    <span className="theme-name">{m.name}</span>
                    <span className="theme-hint">{m.detail}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* ---------- SOUND & PLAYBACK ---------- */}
          <section className="settings-group" data-settings-section="sound">
            <div className="settings-group-title">
              <span className="eyebrow">LISTENING</span>
              <h2><span className="settings-group-icon"><AudioLines size={15} /></span> Sound &amp; playback</h2>
              <p>Personalize local playback, sound shaping and the live visualizer.</p>
            </div>
            <EqPanel idSuffix="settings" />
            <SettingSelect title="Visualizer style" value={viz} options={[...VISUALIZER_MODES]} onChange={setViz} />
            <SettingSelect title="Visualizer quality" value={visualizerQuality} options={["efficient", "balanced", "high"]} onChange={(v) => setVisualizerQuality(v as "efficient" | "balanced" | "high")} />
            <div className="setting-row">
              <div className="label">
                <b>Refresh rate</b>
                <small>
                  Auto follows your monitor ({monitorHz} Hz detected). Options above {monitorHz} Hz are hidden for your display.
                </small>
              </div>
              <Select
                ariaLabel="Refresh rate"
                value={String(visualizerFps)}
                onValueChange={(v) => setVisualizerFps(v === "auto" ? "auto" : (Number(v) as typeof visualizerFps))}
                options={[
                  { value: "auto", label: `Auto — monitor (${monitorHz} Hz)` },
                  ...cappedFpsOptions.map((rate) => ({ value: String(rate), label: `${rate} fps` })),
                ]}
              />
            </div>
            <SettingRange title="Default volume" value={Math.round(volume)} min={0} max={100} onChange={(v) => setVolume(Math.round(v))} suffix="%" />
            <SettingSelect title="Playback speed" value={`${speed}×`} options={["0.25×", "0.5×", "0.75×", "0.8×", "1×", "1.1×", "1.25×", "1.5×", "1.75×", "2×"]} onChange={(v) => setSpeed(Number(v.replace("×", "")))} />
            <div className="setting-row" style={{ borderBottom: 0 }}>
              <div className="label"><b>Crossfade</b><small>Smooth equal-power audio crossfade between consecutive recordings</small></div>
              <Switch
                checked={crossfade.enabled}
                onCheckedChange={(v) => setCrossfade({ ...crossfade, enabled: v })}
              />
            </div>
            {crossfade.enabled && (
              <SettingRange title="Crossfade seconds" value={crossfade.seconds} min={1} max={12} onChange={(v) => setCrossfade({ ...crossfade, seconds: Math.round(v) })} suffix="s" />
            )}
          </section>

          {/* ---------- ACCOUNT & LANGUAGE ---------- */}
          <section className="settings-group" data-settings-section="account">
            <div className="settings-group-title">
              <span className="eyebrow">ACCOUNT &amp; LANGUAGE</span>
              <h2><span className="settings-group-icon"><CircleUserRound size={15} /></span> Your IslamicLib account</h2>
              <p>Sign in once to stream the catalog, save downloads and sync favorites, playlists and history with the website.</p>
            </div>
            <AccountSettingsRow />
            <LanguageSettingsRow />
          </section>

          {/* ---------- PRAYER ALERTS ---------- */}
          <section className="settings-group" data-settings-section="worship">
            <div className="settings-group-title">
              <span className="eyebrow">WORSHIP</span>
              <h2><span className="settings-group-icon"><MoonStar size={15} /></span> Prayer alerts</h2>
              <p>Be notified on this device when each prayer enters. Place, calculation method and madhab are set in the Worship tab.</p>
            </div>
            <PrayerAlertRow />
          </section>

          {/* ---------- LOCAL LIBRARY ---------- */}
          <section className="settings-group" data-settings-section="local">
            <div className="settings-group-title">
              <span className="eyebrow">PRIVATE BY DESIGN</span>
              <h2><span className="settings-group-icon"><HardDrive size={15} /></span> Local library</h2>
              <p>Your own files stay on this device. Online streaming, downloads and sync only happen through your IslamicLib account.</p>
            </div>
            <div className="stats-panel" style={{ display: "flex", gap: 14, alignItems: "center" }}>
              <span className="stat-dot" />
              <div>
                <b style={{ fontSize: 13 }}>{isNativeDesktop ? "Desktop audio ready" : "Desktop playback required"}</b>
                <small style={{ display: "block", fontSize: 11, color: "var(--text-2)" }}>
                  {isNativeDesktop ? "Folder scanning and audio playback stay on this device." : "The browser preview does not access local folders or output audio."}
                </small>
              </div>
              <span className="eyebrow" style={{ marginLeft: "auto" }}>{isNativeDesktop ? "ON DEVICE" : "PREVIEW"}</span>
            </div>
          </section>

          <div className="settings-foot">
            <span>
              <b>Restore IslamicLib defaults</b>
              <br />
              <small>Atmosphere, power profile, accent, material, visualizer, speed, volume, EQ and crossfade return to shipped defaults. Your library, favorites, downloads and account are untouched.</small>
            </span>
            <Button variant="ghost" size="sm" onClick={resetAppearanceAndSound}>
              <RotateCcw size={14} /> Reset defaults
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

function SettingSelect({ title, value, options, onChange }: { title: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="setting-row">
      <div className="label"><b>{title}</b><small>Saved on this device</small></div>
      <Select value={value} onValueChange={onChange} options={options} ariaLabel={title} />
    </div>
  );
}

function SettingRange({ title, value, min, max, onChange, suffix }: { title: string; value: number; min: number; max: number; onChange: (v: number) => void; suffix: string }) {
  return (
    <div className="setting-row">
      <div className="label"><b>{title}</b><small>Saved locally in player preferences</small></div>
      <div className="range-wrap">
        <Slider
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
        <LibraryPage />
      ) : page === "albums" ? (
        <AlbumsPage />
      ) : page === "reciters" ? (
        <RecitersPage />
      ) : page === "playlists" ? (
        <PlaylistsPage />
      ) : page === "favorites" ? (
        <SimpleCollection page="favorites" />
      ) : page === "recent" ? (
        <SimpleCollection page="recent" />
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
