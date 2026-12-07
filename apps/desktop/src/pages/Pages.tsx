import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  AudioLines,
  Check,
  CircleUserRound,
  Disc3,
  FolderPlus,
  Grid2X2,
  HardDrive,
  List,
  Monitor,
  Moon,
  MoonStar,
  Palette,
  Plus,
  Music2,
  Play,
  Shuffle,
  Mic2,
  Heart,
  Library,
  RotateCcw,
  Sun,
  Trash2,
} from "lucide-react";
import { motion } from "framer-motion";
import gsap from "gsap";
import { isOfflineTrack, offlineTracks } from "../lib/library";
import { usePlayer } from "../stores/player";
import { Modal } from "../components/ui/modal";
import type { PageId } from "../types";
import { themes, surfaceMaterials } from "../lib/themes";
import { VISUALIZER_MODES, VISUALIZER_FPS } from "../lib/visualizer";
import { detectRefreshRate, getRefreshRate } from "../lib/refreshRate";
import { TrackCard, TrackList } from "../components/Media";
import { Artwork, ArtworkPlaceholder } from "../components/Artwork";
import { resolveTrackRefs } from "../lib/library";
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
// Route-level pages are code-split: the core home/library experience ships in
// the entry chunk, secondary pages load on demand.
const StatsPage = lazy(() => import("./StatsPage").then((m) => ({ default: m.StatsPage })));
const OnlinePage = lazy(() => import("./OnlinePage").then((m) => ({ default: m.OnlinePage })));
const QuranPage = lazy(() => import("./QuranPage").then((m) => ({ default: m.QuranPage })));
const WorshipPage = lazy(() => import("./WorshipPage").then((m) => ({ default: m.WorshipPage })));
const DownloadsPage = lazy(() => import("./DownloadsPage").then((m) => ({ default: m.DownloadsPage })));
const AccountPage = lazy(() => import("./AccountPage").then((m) => ({ default: m.AccountPage })));
import { BookOpen, Briefcase, ChevronRight, Code2, Globe } from "lucide-react";
import { openExternal } from "../lib/openExternal";
import { formatTime } from "../lib/format";

const pageInfo: Record<
  PageId,
  { eyebrow: string; title: string; sub: string }
> = {
  home: {
    eyebrow: "A ROOM OF YOUR OWN",
    title: "A little space to listen.",
    sub: "Pick up where you left off, or settle into something new.",
  },
  library: {
    eyebrow: "YOUR COLLECTION",
    title: "All nasheeds",
    sub: "A considered collection, close at hand.",
  },
  albums: {
    eyebrow: "COLLECTIONS",
    title: "Albums",
    sub: "Browse the albums represented in your library.",
  },
  reciters: {
    eyebrow: "VOICES",
    title: "Reciters",
    sub: "Browse reciters represented in your library.",
  },
  playlists: {
    eyebrow: "MADE BY YOU",
    title: "Playlists",
    sub: "Gather a few recordings around a moment.",
  },
  favorites: {
    eyebrow: "KEPT CLOSE",
    title: "Favorites",
    sub: "The recordings you return to.",
  },
  recent: {
    eyebrow: "YOUR HISTORY",
    title: "Recently played",
    sub: "A quiet trail of what you have heard.",
  },
  folders: {
    eyebrow: "ON THIS DEVICE",
    title: "Folders",
    sub: "Manage folders indexed by this desktop library.",
  },
  stats: {
    eyebrow: "YOUR LISTENING",
    title: "Insights",
    sub: "A quiet record of how you listen, kept on this device.",
  },
  settings: {
    eyebrow: "MAKE IT YOURS",
    title: "Settings",
    sub: "Appearance and playback preferences.",
  },
  online: {
    eyebrow: "ISLAMICLIB CATALOG",
    title: "Online catalog",
    sub: "Stream nasheeds and naats from the IslamicLib catalog.",
  },
  quran: {
    eyebrow: "THE NOBLE QUR'AN",
    title: "Read & listen",
    sub: "All 114 surahs with translations, recitation and tafsir.",
  },
  worship: {
    eyebrow: "WORSHIP",
    title: "Prayer, dhikr & remembrance",
    sub: "Prayer times, Qibla, Hisn al-Muslim, du'as and guides.",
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
function Home({ onImportFolder }: { onImportFolder: () => void }) {
  const play = usePlayer((s) => s.play),
    setPage = usePlayer((s) => s.setPage),
    allAvailable = usePlayer((s) => s.tracks),
    loading = usePlayer((s) => s.libraryLoading),
    error = usePlayer((s) => s.libraryError),
    positions = usePlayer((s) => s.positions),
    restorePosition = usePlayer((s) => s.restorePosition);
  const available = useMemo(() => offlineTracks(allAvailable), [allAvailable]);
  const inProgress = available
    .filter((t) => (positions[t.id] ?? 0) > 5 && (positions[t.id] ?? 0) < t.duration - 5)
    .sort((a, b) => (positions[b.id] ?? 0) - (positions[a.id] ?? 0))
    .slice(0, 4);
  if (!available.length)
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
                <div className="card-title"><BookOpen size={16} /> Qur'an</div>
                <div className="card-sub">Read, listen and memorise</div>
              </div>
            </button>
            <button className="card-tile" onClick={() => setPage("worship")}>
              <div className="card-body">
                <div className="card-title"><MoonStar size={16} /> Worship</div>
                <div className="card-sub">Prayer times, Hisn and du'as</div>
              </div>
            </button>
          </div>
        </div>
      </>
    );
  const spotlight = available[0]!;
  return (
    <>
      <Heading page="home">
        <Button variant="ghost" onClick={() => setPage("library")}>
          <Library size={15} /> Browse library
        </Button>
      </Heading>
      <section className="hero-now">
        <Spotlight fill="var(--accent)" />
        <BackgroundBeams />
        <div className="hero-now-text">
          <span className="eyebrow">
            <Music2 size={13} /> YOUR MUSIC LIBRARY
          </span>
          <h2>
            Made for <em>stillness.</em>
          </h2>
          <p>Your recordings, ready when you are.</p>
          <div className="hero-now-actions">
            <MagneticButton className="btn btn-primary" onClick={() => play(spotlight.id)}>
              <Play size={15} fill="currentColor" /> Play recording
            </MagneticButton>
            <span className="hero-now-count">{available.length} recordings</span>
          </div>
        </div>
        <div className="hero-now-art">
          <Artwork track={spotlight} size="large" />
        </div>
      </section>
      {inProgress.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">
                <Play size={12} fill="currentColor" /> CONTINUE LISTENING
              </span>
              <h2>Pick up where you left off</h2>
            </div>
          </div>
          <div className="card-grid">
            {inProgress.map((t) => {
              const pos = positions[t.id] ?? 0;
              const pct = Math.round((pos / Math.max(t.duration, 1)) * 100);
              return (
                <button
                  className="card-tile"
                  key={t.id}
                  onClick={() => restorePosition(t.id)}
                >
                  <div className="card-art">
                    <Artwork track={t} />
                    <div className="card-cover-play">
                      <span><Play size={18} fill="currentColor" /></span>
                    </div>
                  </div>
                  <div className="card-body">
                    <div className="card-title">{t.title}</div>
                    <div className="card-sub">{t.reciter}</div>
                    <div className="top-track-bar" style={{ marginTop: 8 }}>
                      <span style={{ width: `${pct}%` }} />
                    </div>
                    <div className="card-sub" style={{ marginTop: 6 }}>
                      {formatTime(pos)} of {formatTime(t.duration)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">YOUR COLLECTION</span>
            <h2>Recent recordings</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setPage("library")}>
            View all <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="card-grid">
          {available.slice(0, 4).map((t) => (
            <Card3D key={t.id} className="h-full">
              <TrackCard track={t} order={available.slice(0, 4).map((x) => x.id)} />
            </Card3D>
          ))}
        </div>
      </section>
      <div className="stats-two-col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginTop: 8 }}>
        <section className="stats-panel">
          <span className="eyebrow">LOCAL-FIRST AUDIO</span>
          <h3 style={{ fontSize: 15, fontWeight: 620, margin: "8px 0 6px" }}>
            Your files remain in their original folders.
          </h3>
          <p style={{ fontSize: 12, color: "var(--text-2)" }}>
            This player reads supported metadata and streams files locally.
            Importing a folder does not move or modify your audio files.
          </p>
          <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => setPage("settings")}>
            Explore settings <ArrowUpRight size={14} />
          </button>
        </section>
        <section className="stats-panel">
          <span className="eyebrow">QUICK ACCESS</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
            <button className="btn btn-ghost btn-sm" style={{ justifyContent: "space-between" }} onClick={() => setPage("favorites")}>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}><Heart size={15} /> Your favorites</span>
              <span style={{ color: "var(--text-3)", fontSize: 11 }}>{usePlayer.getState().favorites.length} saved</span>
            </button>
            <button className="btn btn-ghost btn-sm" style={{ justifyContent: "space-between" }} onClick={() => setPage("reciters")}>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}><Mic2 size={15} /> Reciters</span>
              <span style={{ color: "var(--text-3)", fontSize: 11 }}>{new Set(available.map((t) => t.reciter)).size} voices</span>
            </button>
            <button className="btn btn-ghost btn-sm" style={{ justifyContent: "space-between" }} onClick={() => setPage("playlists")}>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}><Music2 size={15} /> Playlists</span>
              <span style={{ color: "var(--text-3)", fontSize: 11 }}>{usePlayer.getState().playlists.length} collections</span>
            </button>
          </div>
        </section>
      </div>
    </>
  );
}

function LibraryPage() {
  const [view, setView] = useState<"list" | "grid">("list");
  const [sort, setSort] = useState("title");
  const query = usePlayer((s) => s.query),
    allTracks = usePlayer((s) => s.tracks),
    loading = usePlayer((s) => s.libraryLoading);
  const tracks = useMemo(() => offlineTracks(allTracks), [allTracks]);
  const items = useMemo(
    () =>
      tracks
        .filter((t) =>
          `${t.title} ${t.reciter} ${t.album}`.toLowerCase().includes(query.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "reciter"
            ? a.reciter.localeCompare(b.reciter)
            : sort === "length"
              ? a.duration - b.duration
              : a.title.localeCompare(b.title),
        ),
    [sort, query, tracks],
  );
  return (
    <>
      <Heading page="library">
        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`icon-btn ${view === "list" ? "" : ""}`}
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
      <div className="toolbar">
        <span className="count">{items.length} recordings</span>
        <Select
          value={sort}
          onValueChange={setSort}
          options={[{ value: "title", label: "Title" }, { value: "reciter", label: "Reciter" }, { value: "length", label: "Duration" }]}
          ariaLabel="Sort recordings"
        />
      </div>
      {loading ? (
        <div className="empty-state"><p>Reading your library…</p></div>
      ) : view === "list" ? (
        <TrackList items={items} />
      ) : (
        <div className="card-grid">
          {items.map((t) => (
            <TrackCard key={t.id} track={t} order={items.map((x) => x.id)} />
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
  const storeTracks = usePlayer((s) => s.tracks),
    tracks = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  // Deep-link: "Go to album" from the track context menu lands here.
  useEffect(() => {
    const intent = usePlayer.getState().pageIntent;
    if (intent?.kind === "album" && intent.value) {
      setSelected(intent.value);
    }
    if (intent) usePlayer.getState().setPageIntent(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const albums = [...new Set(tracks.map((t) => t.album))];
  if (selected) {
    const items = tracks.filter((t) => t.album === selected);
    const first = items[0];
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
          <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>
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
            <p>{first.reciter} · {items.length} recordings</p>
            <div className="hero-now-actions">
              <button className="btn btn-primary" onClick={() => usePlayer.getState().play(first.id)}>
                <Play size={15} fill="currentColor" /> Play album
              </button>
              <button className="btn btn-ghost" onClick={() => {
                const ordered = [...items].sort(() => Math.random() - 0.5);
                usePlayer.setState({ queue: ordered.map((t) => t.id) });
                usePlayer.getState().play(ordered[0]!.id);
              }}>
                <Shuffle size={15} /> Shuffle
              </button>
            </div>
          </div>
        </div>
        <TrackList items={items} />
      </>
    );
  }
  return (
    <>
      <Heading page="albums" />
      {albums.length === 0 ? (
        <Empty title="No albums yet" text="Add a local music folder to discover album tags." />
      ) : (
        <div className="tile-grid">
          {albums.map((album) => {
            const list = tracks.filter((t) => t.album === album),
              t = list[0]!;
            return (
              <button className="tile" key={album} onClick={() => setSelected(album)}>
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
  const storeTracks = usePlayer((s) => s.tracks),
    tracks = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  // Deep-link: "Go to reciter" from the track context menu lands here.
  useEffect(() => {
    const intent = usePlayer.getState().pageIntent;
    if (intent?.kind === "reciter" && intent.value) {
      setSelected(intent.value);
    }
    if (intent) usePlayer.getState().setPageIntent(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const names = [...new Set(tracks.map((t) => t.reciter))];
  if (selected) {
    const items = tracks.filter((t) => t.reciter === selected);
    if (items.length === 0) {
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
          <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>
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
            <p>Recordings grouped by the artist metadata in your local library.</p>
            <div className="hero-now-actions">
              <button className="btn btn-primary" onClick={() => usePlayer.getState().play(items[0]!.id)}>
                <Play size={15} fill="currentColor" /> Play collection
              </button>
            </div>
          </div>
        </div>
        <TrackList items={items} />
      </>
    );
  }
  return (
    <>
      <Heading page="reciters" />
      {names.length === 0 ? (
        <Empty title="No artists yet" text="Add a local music folder to discover artist tags." />
      ) : (
        <div className="tile-grid">
          {names.map((name, i) => {
            const list = tracks.filter((t) => t.reciter === name);
            return (
              <button className="tile" key={name} onClick={() => setSelected(name)}>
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
  const storeTracks = usePlayer((s) => s.tracks),
    library = useMemo(() => offlineTracks(storeTracks), [storeTracks]);
  const snapshots = usePlayer((s) => s.trackSnapshots);
  const tracks = storeTracks; // curated playlist contents may hold online ids
  const selected = playlists.find((p) => p.id === active);
  const activeTracks = selected
    ? resolveTrackRefs(selected.ids, tracks, snapshots)
    : [];
  const addFirst = selected?.id ?? playlists[0]?.id;
  if (selected)
    return (
      <>
        <Heading page="playlists">
          <div className="page-head-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setActive(null)}>
              <ArrowLeft size={14} /> Playlists
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => {
              const renamed = window.prompt("Rename playlist", selected.name);
              if (renamed?.trim()) rename(selected.id, renamed.trim());
            }}>Rename</button>
            <button className="btn btn-ghost btn-sm" onClick={() => {
              if (window.confirm(`Delete “${selected.name}”?`)) { remove(selected.id); setActive(null); }
            }}>Delete</button>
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
              <button className="btn btn-primary" disabled={!activeTracks.length} onClick={() =>
                activeTracks[0] && usePlayer.getState().play(activeTracks[0].id)
              }>
                <Play size={15} fill="currentColor" /> Play playlist
              </button>
            </div>
          </div>
        </div>
        {activeTracks.length ? (
          <TrackList items={activeTracks} onRemove={(t) => removeTrack(selected.id, t.id)} />
        ) : (
          <Empty title="A fresh playlist" text="Add recordings from your local library after scanning a folder." />
        )}
        {library.length > 0 && (
          <section className="section" style={{ marginTop: 26 }}>
            <div className="section-head">
              <div>
                <span className="eyebrow">ADD TO THIS PLAYLIST</span>
                <h2>Library recordings</h2>
              </div>
            </div>
            <TrackList items={library.filter((t) => !selected.ids.includes(t.id))} onAdd={(t) => add(selected.id, t.id)} />
          </section>
        )}
      </>
    );
  return (
    <>
      <Heading page="playlists">
        <form className="new-playlist" style={{ display: "flex", gap: 8 }} onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) { create(name.trim()); setName(""); }
        }}>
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
      {playlists.length === 0 ? (
        <Empty title="Create your first playlist" text="Playlists are saved on this device. Add recordings after scanning a music folder." />
      ) : (
        <div className="tile-grid">
          {playlists.map((p) => {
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
          <TrackList items={library.slice(0, 5)} onAdd={addFirst ? (t) => add(addFirst, t.id) : undefined} />
        </section>
      )}
    </>
  );
}

function SimpleCollection({ page }: { page: "favorites" | "recent" }) {
  const ids =
    page === "favorites"
      ? usePlayer((s) => s.favorites)
      : usePlayer((s) => s.recentIds);
  const storeTracks = usePlayer((s) => s.tracks);
  const snapshots = usePlayer((s) => s.trackSnapshots);
  const items = resolveTrackRefs(ids, storeTracks, snapshots).filter(isOfflineTrack);
  return (
    <>
      <Heading page={page} />
      {items.length ? (
        <TrackList items={items} />
      ) : (
        <Empty
          title={page === "favorites" ? "Nothing saved here yet" : "No listening history yet"}
          text={page === "favorites" ? "Tap the heart beside a track to keep it close." : "Tracks you start playing will appear here."}
        />
      )}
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
    loading = usePlayer((s) => s.libraryLoading),
    error = usePlayer((s) => s.libraryError),
    allTracks = usePlayer((s) => s.tracks),
    removeFolder = usePlayer((s) => s.removeFolder);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const pendingCount = pendingRemove
    ? allTracks.filter((t) => isPathInside(pendingRemove, t.path)).length
    : 0;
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
        <button className="btn btn-ghost" disabled={loading || !isNativeDesktop} onClick={onImportFolder}>
          <FolderPlus size={15} /> {isNativeDesktop ? "Add folder" : "Desktop app required"}
        </button>
      </Heading>
      {error && <div style={{ color: "var(--accent)", fontSize: 12, marginBottom: 12 }}>{error}</div>}
      <div className="stats-panel" style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, display: "grid", placeItems: "center", background: "var(--surface-2)", color: "var(--accent)" }}>
          <Music2 size={24} />
        </div>
        <div>
          <b style={{ fontSize: 14 }}>{isNativeDesktop ? "Local audio folders" : "Local folders"}</b>
          <p style={{ fontSize: 12, color: "var(--text-2)", marginTop: 2 }}>
            {isNativeDesktop
              ? "Folders are indexed locally. Audio files remain where they are; removing a folder from the list does not delete files."
              : "Folder scanning is available in the installed IslamicLib desktop player. This browser view does not access your files."}
          </p>
          <span className="eyebrow" style={{ marginTop: 6 }}>
            {isNativeDesktop ? `${allTracks.length} TRACKS INDEXED` : "DESKTOP APP REQUIRED"}
          </span>
        </div>
      </div>
      {folders.length > 0 && (
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 8 }}>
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

const SETTINGS_SECTIONS = [
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "sound", label: "Sound & playback", icon: AudioLines },
  { id: "account", label: "Account & language", icon: CircleUserRound },
  { id: "worship", label: "Prayer alerts", icon: MoonStar },
  { id: "local", label: "Local library", icon: HardDrive },
  { id: "about", label: "About & credits", icon: BookOpen },
] as const;
type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];

const CURATED_ACCENTS = [
  "#ff7182", "#f39c6b", "#e5c07b", "#a7d78f", "#8dd6c7",
  "#79c8ee", "#b8a6ff", "#fa8baf", "#6fe0c0", "#bd9aff",
];
/** Curated palette plus every atmosphere's own accent — the selection ring
 * must always have a match, since picking a theme auto-pairs its accent. */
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
  const [section, setSection] = useState<SettingsSectionId>("appearance");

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

  // gsap stagger-in for the settings groups on mount —
  // layout effect so the hidden state is applied before first paint
  useLayoutEffect(() => {
    if (!rootRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".settings-group",
        { autoAlpha: 0, y: 24 },
        { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.09, ease: "power3.out", clearProps: "all" },
      );
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const jumpTo = (id: SettingsSectionId) =>
    document
      .querySelector(`[data-settings-section="${id}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

  const resetAppearanceAndSound = () => {
    setTheme("watermelon");
    setAppearanceMode("system");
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
          {/* ---------- APPEARANCE ---------- */}
          <section className="settings-group" data-settings-section="appearance">
            <div className="settings-group-title">
              <span className="eyebrow">THE ROOM</span>
              <h2><span className="settings-group-icon"><Palette size={15} /></span> Appearance</h2>
              <p>Mode, atmosphere, accent and finish — everything is saved on this device.</p>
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
              <div className="label" style={{ marginBottom: 10 }}><b>Surface material</b><small>Finish used across panels, cards and the sidebar</small></div>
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
              <div className="label"><b>Refresh rate</b><small><DetectedFpsHint /></small></div>
              <Select
                ariaLabel="Refresh rate"
                value={String(visualizerFps)}
                onValueChange={(v) => setVisualizerFps(v === "auto" ? "auto" : (Number(v) as typeof visualizerFps))}
                options={[
                  { value: "auto", label: "Auto — monitor Hz" },
                  ...VISUALIZER_FPS.map((rate) => ({ value: String(rate), label: `${rate} fps` })),
                ]}
              />
            </div>
            <SettingRange title="Default volume" value={volume} min={0} max={100} onChange={setVolume} suffix="%" />
            <SettingSelect title="Playback speed" value={`${speed}×`} options={["0.25×", "0.5×", "0.75×", "0.8×", "1×", "1.1×", "1.25×", "1.5×", "1.75×", "2×"]} onChange={(v) => setSpeed(Number(v.replace("×", "")))} />
            <div className="setting-row" style={{ borderBottom: 0 }}>
              <div className="label"><b>Crossfade</b><small>Fade between recordings for a continuous listen</small></div>
              <Switch
                checked={crossfade.enabled}
                onCheckedChange={(v) => setCrossfade({ ...crossfade, enabled: v })}
              />
            </div>
            {crossfade.enabled && (
              <SettingRange title="Crossfade seconds" value={crossfade.seconds} min={1} max={12} onChange={(v) => setCrossfade({ ...crossfade, seconds: v })} suffix="s" />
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

          {/* ---------- ABOUT & CREDITS ---------- */}
          <section className="settings-group" data-settings-section="about">
            <div className="settings-group-title">
              <span className="eyebrow">UPDATES &amp; CREDITS</span>
              <h2><span className="settings-group-icon"><BookOpen size={15} /></span> About &amp; updates</h2>
              <p>IslamicLib brings the website catalog, Qur&apos;an reader, worship tools and your local nasheed collection together in one calm listening room.</p>
            </div>
            <UpdateChecker />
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

          <div className="settings-foot">
            <span>
              <b>Restore IslamicLib defaults</b>
              <br />
              <small>Atmosphere, accent, material, visualizer, speed, volume, EQ and crossfade return to shipped defaults. Your library, favorites, downloads and account are untouched.</small>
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

function DetectedFpsHint() {
  const [rate, setRate] = useState<number | null>(() => getRefreshRate());
  useEffect(() => {
    detectRefreshRate();
    const id = window.setInterval(() => {
      const current = getRefreshRate();
      if (current !== null) {
        setRate(current);
        window.clearInterval(id);
      }
    }, 400);
    return () => window.clearInterval(id);
  }, []);
  return (
    <>
      {rate
        ? `Auto follows your monitor (${rate} Hz detected). Pick a fixed rate to cap it.`
        : "Auto follows your monitor. Pick a fixed rate to cap it."}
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
          onValueChange={(v) => onChange(v[0]!)}
          className="w-36"
        />
        <b className="range-value">{value}{suffix}</b>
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
