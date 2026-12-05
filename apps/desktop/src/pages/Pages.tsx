import { useMemo, useState, type CSSProperties } from "react";
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Disc3,
  FolderPlus,
  Grid2X2,
  List,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Play,
  Shuffle,
  Mic2,
  Music2,
  Heart,
  Library,
} from "lucide-react";
import { tracks } from "../data/tracks";
import { usePlayer } from "../stores/player";
import type {
  AppearanceMode,
  PageId,
  SurfaceMaterial,
  ThemeId,
  Track,
} from "../types";
import { TrackCard, TrackShelf, TrackTable } from "../components/Media";
import { Artwork, ArtworkPlaceholder } from "../components/Artwork";
import { isNativeDesktop } from "../services/adapters";
import { StatsPage } from "./StatsPage";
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
    <div className="page-heading">
      <div>
        <span className="overline">{d.eyebrow}</span>
        <h1>{d.title}</h1>
        <p>{d.sub}</p>
      </div>
      {children}
    </div>
  );
}
function Home({ onImportFolder }: { onImportFolder: () => void }) {
  const play = usePlayer((s) => s.play),
    setPage = usePlayer((s) => s.setPage),
    available = usePlayer((s) => s.tracks),
    loading = usePlayer((s) => s.libraryLoading),
    error = usePlayer((s) => s.libraryError),
    positions = usePlayer((s) => s.positions),
    restorePosition = usePlayer((s) => s.restorePosition);
  const inProgress = available
    .filter((t) => (positions[t.id] ?? 0) > 5 && (positions[t.id] ?? 0) < t.duration - 5)
    .sort(
      (a, b) =>
        (positions[b.id] ?? 0) - (positions[a.id] ?? 0),
    )
    .slice(0, 3);
  if (!available.length)
    return (
      <>
        <Heading page="home" />
        <section className={`empty-room-hero ${loading ? "is-loading" : ""}`}>
          <div className="empty-room-copy">
            <span className="overline">
              <Sparkles size={13} /> YOUR MUSIC, YOUR SPACE
            </span>
            <h2>
              {loading ? (
                <>
                  Gathering your
                  <br />
                  <em>recordings.</em>
                </>
              ) : (
                <>
                  A quieter place
                  <br />
                  for <em>what moves you.</em>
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
              className="primary-button empty-room-action"
              disabled={loading || !isNativeDesktop}
              onClick={onImportFolder}
              title={
                isNativeDesktop
                  ? "Choose a local music folder"
                  : "Install the desktop player to scan local folders"
              }
            >
              <FolderPlus size={16} />
              {isNativeDesktop
                ? "Choose your music folder"
                : "Desktop app required"}
            </button>
            <div className="empty-room-promise">
              <span>
                <i /> Private by design
              </span>
              <span>Local files · no uploads</span>
            </div>
          </div>
          <div className="empty-room-art" aria-hidden="true">
            <div className="empty-room-disc">
              <span className="disc-label">
                <img src="/brand/islamiclib-mark.svg" alt="" />
              </span>
            </div>
            <div className="empty-room-glint" />
            <div className="empty-room-art-caption">
              <span>ISLAMICLIB</span>
              <small>A LISTENING ROOM OF YOUR OWN</small>
            </div>
          </div>
          <div className="empty-room-number">
            01 <i>/</i> YOUR LIBRARY
          </div>
        </section>
        <div className="empty-room-footnote">
          <span>MADE FOR YOUR LOCAL COLLECTION</span>
          <p>
            IslamicLib organizes recordings already on your device. It does not
            provide an online catalog.
          </p>
        </div>
      </>
    );
  const spotlight = available[0]!;
  return (
    <>
      <Heading page="home">
        <button className="soft-button" onClick={() => setPage("library")}>
          <Library size={15} /> Browse library
        </button>
      </Heading>
      <section className="hero-feature">
        <div className="hero-text">
          <span className="overline">
            <Sparkles size={13} /> YOUR MUSIC LIBRARY
          </span>
          <h2>
            Made for
            <br />
            <em>stillness.</em>
          </h2>
          <p>Your recordings, ready when you are.</p>
          <div className="hero-actions">
            <button
              className="primary-button"
              onClick={() => play(spotlight.id)}
            >
              <Play size={15} fill="currentColor" /> Play recording
            </button>
            <span>{available.length} recordings</span>
          </div>
        </div>
        <div className="hero-art-stack">
          <Artwork track={spotlight} size="large" />
          <span className="hero-art-label">
            {spotlight.album}
            <br />
            <i>ON THIS DEVICE</i>
          </span>
        </div>
        <div className="hero-index">
          01 <i>/</i> {String(Math.max(available.length, 1)).padStart(2, "0")}
        </div>
      </section>
      {inProgress.length > 0 && (
        <section className="shelf continue-shelf">
          <div className="section-heading">
            <div>
              <span className="overline">
                <Play size={12} fill="currentColor" /> CONTINUE LISTENING
              </span>
              <h2>Pick up where you left off</h2>
            </div>
          </div>
          <div className="continue-grid">
            {inProgress.map((t) => {
              const pos = positions[t.id] ?? 0;
              const pct = Math.round((pos / Math.max(t.duration, 1)) * 100);
              return (
                <button
                  className="continue-card"
                  key={t.id}
                  onClick={() => restorePosition(t.id)}
                >
                  <Artwork track={t} />
                  <div className="continue-meta">
                    <b>{t.title}</b>
                    <small>{t.reciter}</small>
                    <div className="continue-progress">
                      <span style={{ width: `${pct}%` }} />
                    </div>
                    <em>{formatTime(pos)} of {formatTime(t.duration)}</em>
                  </div>
                  <span className="continue-resume">
                    <Play size={13} fill="currentColor" /> Resume
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <TrackShelf
        title="Your collection"
        items={available.slice(0, 4)}
        action={() => setPage("library")}
      />
      <div className="home-bottom-grid">
        <section className="listening-note">
          <span className="overline">LOCAL-FIRST AUDIO</span>
          <h3>Your files remain in their original folders.</h3>
          <p>
            This player reads supported metadata and streams files locally.
            Importing a folder does not move or modify your audio files.
          </p>
          <button className="text-button" onClick={() => setPage("settings")}>
            Explore settings <ArrowUpRight size={14} />
          </button>
        </section>
        <section className="quick-links">
          <span className="overline">QUICK ACCESS</span>
          <button onClick={() => setPage("favorites")}>
            <Heart size={17} /> Your favorites{" "}
            <span>{usePlayer.getState().favorites.length} saved</span>
          </button>
          <button onClick={() => setPage("reciters")}>
            <Mic2 size={17} /> Reciters{" "}
            <span>{new Set(available.map((t) => t.reciter)).size} voices</span>
          </button>
          <button onClick={() => setPage("playlists")}>
            <Music2 size={17} /> Your playlists{" "}
            <span>{usePlayer.getState().playlists.length} collections</span>
          </button>
        </section>
      </div>
    </>
  );
}

function LibraryPage() {
  const [view, setView] = useState<"list" | "grid">("list");
  const [sort, setSort] = useState("title");
  const [selection, setSelection] = useState(false);
  const query = usePlayer((s) => s.query),
    allTracks = usePlayer((s) => s.tracks),
    loading = usePlayer((s) => s.libraryLoading);
  const items = useMemo(
    () =>
      allTracks
        .filter((t) =>
          `${t.title} ${t.reciter} ${t.album}`
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "reciter"
            ? a.reciter.localeCompare(b.reciter)
            : sort === "length"
              ? a.duration - b.duration
              : a.title.localeCompare(b.title),
        ),
    [sort, query, allTracks],
  );
  return (
    <>
      <Heading page="library">
        <div className="heading-actions">
          <button
            className={`soft-button ${selection ? "selected" : ""}`}
            onClick={() => setSelection(!selection)}
          >
            {selection ? <Check size={15} /> : <SlidersHorizontal size={15} />}{" "}
            {selection ? "Done" : "Select"}
          </button>
          <button
            className="icon-button view-button"
            aria-label="List view"
            onClick={() => setView("list")}
          >
            <List size={16} />
          </button>
          <button
            className="icon-button view-button"
            aria-label="Grid view"
            onClick={() => setView("grid")}
          >
            <Grid2X2 size={16} />
          </button>
        </div>
      </Heading>
      <div className="collection-toolbar">
        <span>{items.length} recordings</span>
        <label>
          <ArrowDownWideNarrow size={14} />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort recordings"
          >
            <option value="title">Title</option>
            <option value="reciter">Reciter</option>
            <option value="length">Duration</option>
          </select>
        </label>
      </div>
      {loading ? (
        <div className="empty-state">Reading your library…</div>
      ) : view === "list" ? (
        <TrackTable items={items} selection={selection} />
      ) : (
        <div className="card-grid library-grid">
          {items.map((t) => (
            <TrackCard key={t.id} track={t} />
          ))}
        </div>
      )}
      {items.length === 0 && !loading && (
        <Empty
          title={query ? "Nothing found" : "Your library is empty"}
          text={
            query
              ? "Try a different title, reciter, or album."
              : "Add a local folder to index your audio files."
          }
        />
      )}
    </>
  );
}

function AlbumsPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const albums = [...new Set(tracks.map((t) => t.album))];
  if (selected) {
    const items = tracks.filter((t) => t.album === selected);
    const first = items[0];
    if (!first) {
      return (
        <>
          <Heading page="albums" />
          <Empty
            title="No recordings in this album"
            text="Add a local music folder to refresh your album list."
          />
        </>
      );
    }
    return (
      <>
        <Heading page="albums">
          <button className="soft-button" onClick={() => setSelected(null)}>
            <ArrowLeft size={14} /> All albums
          </button>
        </Heading>
        <div className="detail-hero">
          <Artwork track={first} />
          <div>
            <span className="overline">
              ALBUM · {first.year || "YEAR NOT TAGGED"}
            </span>
            <h2>{selected}</h2>
            <p>
              {first.reciter} · {items.length} recordings
            </p>
            <div className="hero-actions">
              <button
                className="primary-button"
                onClick={() => usePlayer.getState().play(first.id)}
              >
                <Play size={15} fill="currentColor" /> Play album
              </button>
              <button
                className="soft-button"
                onClick={() => {
                  const ordered = [...items].sort(() => Math.random() - 0.5);
                  usePlayer.setState({ queue: ordered.map((t) => t.id) });
                  usePlayer.getState().play(ordered[0]!.id);
                }}
              >
                <Shuffle size={15} /> Shuffle
              </button>
            </div>
          </div>
        </div>
        <TrackTable items={items} />
      </>
    );
  }
  return (
    <>
      <Heading page="albums" />
      {albums.length === 0 ? (
        <Empty
          title="No albums yet"
          text="Add a local music folder to discover album tags."
        />
      ) : (
        <div className="album-grid">
          {albums.map((album) => {
            const list = tracks.filter((t) => t.album === album),
              t = list[0]!;
            return (
              <button
                className="album-tile"
                key={album}
                onClick={() => setSelected(album)}
              >
                <div className="album-cover">
                  <Artwork track={t} />
                  <span className="album-play">
                    <ArrowUpRight size={17} />
                  </span>
                </div>
                <b>{album}</b>
                <small>
                  {t.reciter} <i /> {list.length} tracks
                </small>
                <span className="album-year">
                  {t.year || "Year not tagged"}
                </span>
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
  const names = [...new Set(tracks.map((t) => t.reciter))];
  if (selected) {
    const items = tracks.filter((t) => t.reciter === selected);
    if (items.length === 0) {
      return (
        <>
          <Heading page="reciters" />
          <Empty
            title="No recordings for this artist"
            text="Rescan your music folders to refresh artist tags."
          />
        </>
      );
    }
    return (
      <>
        <Heading page="reciters">
          <button className="soft-button" onClick={() => setSelected(null)}>
            <ArrowLeft size={14} /> All reciters
          </button>
        </Heading>
        <div className="reciter-detail">
          <div className="reciter-large">
            <Mic2 size={34} />
          </div>
          <div>
            <span className="overline">ARTIST TAG FROM YOUR FILES</span>
            <h2>{selected}</h2>
            <p>
              Recordings grouped by the artist metadata in your local library.
            </p>
            <button
              className="primary-button"
              onClick={() => usePlayer.getState().play(items[0]!.id)}
            >
              <Play size={15} fill="currentColor" /> Play collection
            </button>
          </div>
        </div>
        <TrackTable items={items} />
      </>
    );
  }
  return (
    <>
      <Heading page="reciters" />
      {names.length === 0 ? (
        <Empty
          title="No artists yet"
          text="Add a local music folder to discover artist tags."
        />
      ) : (
        <div className="reciter-grid">
          {names.map((name, i) => {
            const list = tracks.filter((t) => t.reciter === name);
            return (
              <button
                className="reciter-tile"
                key={name}
                onClick={() => setSelected(name)}
              >
                <div className={`reciter-portrait portrait-${i}`}>
                  <span>{name.split(" ").at(-1)?.[0]}</span>
                  <i />
                </div>
                <div>
                  <b>{name}</b>
                  <small>{list.length} recordings</small>
                  <span>
                    {[...new Set(list.map((t) => t.album))].length} albums
                  </span>
                </div>
                <ArrowUpRight size={15} />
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
  const selected = playlists.find((p) => p.id === active);
  const activeTracks =
    selected?.ids
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is Track => !!t) ?? [];
  const addFirst = selected?.id ?? playlists[0]?.id;
  if (selected)
    return (
      <>
        <Heading page="playlists">
          <div className="heading-actions">
            <button className="soft-button" onClick={() => setActive(null)}>
              <ArrowLeft size={14} /> Playlists
            </button>
            <button
              className="soft-button"
              onClick={() => {
                const renamed = window.prompt("Rename playlist", selected.name);
                if (renamed?.trim()) rename(selected.id, renamed.trim());
              }}
            >
              Rename
            </button>
            <button
              className="soft-button"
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
        <div className="playlist-detail">
          {activeTracks[0] ? (
            <Artwork track={activeTracks[0]} />
          ) : (
            <ArtworkPlaceholder className="playlist-detail-art-empty" />
          )}
          <div>
            <span className="overline">
              YOUR COLLECTION · {activeTracks.length} RECORDINGS
            </span>
            <h2>{selected.name}</h2>
            <p>Saved locally on this device.</p>
            <button
              className="primary-button"
              disabled={!activeTracks.length}
              onClick={() =>
                activeTracks[0] && usePlayer.getState().play(activeTracks[0].id)
              }
            >
              <Play size={15} fill="currentColor" /> Play playlist
            </button>
          </div>
        </div>
        {activeTracks.length ? (
          <TrackTable
            items={activeTracks}
            onRemove={(t) => removeTrack(selected.id, t.id)}
          />
        ) : (
          <Empty
            title="A fresh playlist"
            text="Add recordings from your local library after scanning a folder."
          />
        )}
        {tracks.length > 0 && (
          <section className="shelf">
            <div className="section-heading">
              <div>
                <span className="overline">ADD TO THIS PLAYLIST</span>
                <h2>Library recordings</h2>
              </div>
            </div>
            <TrackTable
              items={tracks.filter((t) => !selected.ids.includes(t.id))}
              onAdd={(t) => add(selected.id, t.id)}
            />
          </section>
        )}
      </>
    );
  return (
    <>
      <Heading page="playlists">
        <form
          className="new-playlist"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) {
              create(name.trim());
              setName("");
            }
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name a new playlist"
            aria-label="New playlist name"
          />
          <button className="primary-button" type="submit">
            <Plus size={15} /> Create
          </button>
        </form>
      </Heading>
      {playlists.length === 0 ? (
        <Empty
          title="Create your first playlist"
          text="Playlists are saved on this device. Add recordings after scanning a music folder."
        />
      ) : (
        <div className="playlist-grid">
          {playlists.map((p) => {
            const track = tracks.find((item) => item.id === p.ids[0]);
            return (
              <article className="playlist-card" key={p.id}>
                <button
                  className="playlist-art"
                  onClick={() => setActive(p.id)}
                >
                  {track ? <Artwork track={track} /> : <ArtworkPlaceholder />}
                  <span>
                    <ArrowUpRight size={16} />
                  </span>
                </button>
                <div>
                  <button
                    className="playlist-title"
                    onClick={() => setActive(p.id)}
                  >
                    {p.name}
                  </button>
                  <small>
                    {p.ids.length} recordings <i /> YOUR COLLECTION
                  </small>
                  <button
                    className="text-button"
                    onClick={() => setActive(p.id)}
                  >
                    Open collection <ArrowUpRight size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {tracks.length > 0 && (
        <section className="shelf">
          <div className="section-heading">
            <div>
              <span className="overline">ADD SOMETHING TO A COLLECTION</span>
              <h2>Library recordings</h2>
            </div>
            <span className="muted-small">Choose a playlist to add tracks</span>
          </div>
          <TrackTable
            items={tracks.slice(0, 5)}
            onAdd={addFirst ? (t) => add(addFirst, t.id) : undefined}
          />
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
  usePlayer((s) => s.tracks);
  const items = ids
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is Track => !!t);
  return (
    <>
      <Heading page={page} />
      {items.length ? (
        <TrackTable items={items} />
      ) : (
        <Empty
          title={
            page === "favorites"
              ? "Nothing saved here yet"
              : "No listening history yet"
          }
          text={
            page === "favorites"
              ? "Tap the heart beside a track to keep it close."
              : "Tracks you start playing will appear here."
          }
        />
      )}
    </>
  );
}
function FoldersPage({ onImportFolder }: { onImportFolder: () => void }) {
  const folders = usePlayer((s) => s.folders),
    loading = usePlayer((s) => s.libraryLoading),
    error = usePlayer((s) => s.libraryError),
    allTracks = usePlayer((s) => s.tracks);
  return (
    <>
      <Heading page="folders">
        <button
          className="soft-button"
          disabled={loading || !isNativeDesktop}
          onClick={onImportFolder}
        >
          <FolderPlus size={15} />{" "}
          {isNativeDesktop ? "Add folder" : "Desktop app required"}
        </button>
      </Heading>
      {error && <div className="notice-line">{error}</div>}
      <div className="folder-preview">
        <div className="folder-icon">
          <Music2 size={22} />
        </div>
        <div>
          <b>{isNativeDesktop ? "Local audio folders" : "Local folders"}</b>
          <p>
            {isNativeDesktop
              ? "Folders are indexed locally. Audio files remain where they are; removing a folder from the list does not delete files."
              : "Folder scanning is available in the installed IslamicLib desktop player. This browser view does not access your files."}
          </p>
          <span className="adapter-tag">
            {isNativeDesktop
              ? `${allTracks.length} TRACKS INDEXED`
              : "DESKTOP APP REQUIRED"}
          </span>
        </div>
      </div>
      {folders.length > 0 && (
        <div className="folder-list-view">
          {folders.map((folder) => (
            <div className="folder-entry" key={folder}>
              <FolderPlus size={15} />
              <span title={folder}>{folder}</span>
              <small>INDEXED</small>
            </div>
          ))}
        </div>
      )}
      {loading && <div className="notice-line">Scanning folder metadata…</div>}
    </>
  );
}
const themes: {
  id: ThemeId;
  name: string;
  mode: "dark" | "light";
  swatches: string[];
}[] = [
  {
    id: "watermelon",
    name: "Watermelon",
    mode: "dark",
    swatches: ["#101a17", "#20302a", "#ff7182"],
  },
  {
    id: "midnight",
    name: "Midnight",
    mode: "dark",
    swatches: ["#101013", "#1c1c22", "#b8a6ff"],
  },
  {
    id: "obsidian",
    name: "Obsidian",
    mode: "dark",
    swatches: ["#0b0c0e", "#191c20", "#c3c9cf"],
  },
  {
    id: "aurora",
    name: "Aurora",
    mode: "dark",
    swatches: ["#0b1214", "#172426", "#8dd6c7"],
  },
  {
    id: "dune",
    name: "Dune",
    mode: "dark",
    swatches: ["#211c17", "#352c23", "#d4ad78"],
  },
  {
    id: "rose",
    name: "Rosewood",
    mode: "dark",
    swatches: ["#1a1117", "#34202a", "#fa8baf"],
  },
  {
    id: "ocean",
    name: "Ocean",
    mode: "dark",
    swatches: ["#0c1722", "#1d3346", "#79c8ee"],
  },
  {
    id: "amethyst",
    name: "Amethyst",
    mode: "dark",
    swatches: ["#100e1b", "#211c34", "#bd9aff"],
  },
  {
    id: "forest",
    name: "Forest",
    mode: "dark",
    swatches: ["#0c1712", "#1f3328", "#90cda7"],
  },
  {
    id: "paper",
    name: "Paper",
    mode: "light",
    swatches: ["#f1eee8", "#ebe7df", "#7563a8"],
  },
  {
    id: "mist",
    name: "Mist",
    mode: "light",
    swatches: ["#eef3f6", "#dfe9ef", "#587b9b"],
  },
  {
    id: "ivory",
    name: "Ivory",
    mode: "light",
    swatches: ["#f6f1e7", "#eee5d5", "#a07b39"],
  },
  {
    id: "rose-light",
    name: "Rose Silk",
    mode: "light",
    swatches: ["#fbf0f3", "#f3dfe5", "#b85d78"],
  },
  {
    id: "indigo",
    name: "Indigo",
    mode: "dark",
    swatches: ["#0d1020", "#1d2240", "#8ea2ff"],
  },
  {
    id: "ember",
    name: "Ember",
    mode: "dark",
    swatches: ["#1a1010", "#33201c", "#ff9a5a"],
  },
  {
    id: "mint",
    name: "Mint",
    mode: "dark",
    swatches: ["#0c1715", "#1d3530", "#6fe0c0"],
  },
];
const surfaceMaterials: {
  id: SurfaceMaterial;
  name: string;
  detail: string;
}[] = [
  { id: "soft", name: "Soft", detail: "Quiet solid surfaces" },
  { id: "glass", name: "Glass", detail: "Transparent layers" },
  { id: "acrylic", name: "Acrylic", detail: "Tinted blur" },
  { id: "frost", name: "Frost", detail: "Diffused, cool panels" },
  { id: "clay", name: "Clay", detail: "Soft raised surfaces" },
];
const equalizerPresets = [
  { name: "Flat", detail: "No tonal adjustment", bands: [0, 0, 0, 0, 0] },
  {
    name: "Nasheed",
    detail: "Presence for lead vocals with restrained lows",
    bands: [-2, -1, 2, 2, -1],
  },
  {
    name: "Duff",
    detail: "Gentle frame-drum weight without harsh highs",
    bands: [2, 1, 0, -1, -2],
  },
  {
    name: "Vocal",
    detail: "Forward midrange for spoken or sung voices",
    bands: [-2, 0, 3, 3, 1],
  },
  {
    name: "Warm",
    detail: "Fuller low end and softened top end",
    bands: [3, 2, 0, -1, -2],
  },
  {
    name: "Bass",
    detail: "More low-frequency impact",
    bands: [5, 3, 0, -1, -1],
  },
  {
    name: "Presence",
    detail: "Extra definition in upper mids",
    bands: [-1, -1, 1, 3, 2],
  },
  { name: "Soft", detail: "Smooth, relaxed treble", bands: [1, 1, -1, -1, -2] },
];
const equalizerBands = ["60 Hz", "250 Hz", "1 kHz", "4 kHz", "12 kHz"];
function SettingsPage() {
  const theme = usePlayer((s) => s.theme),
    setTheme = usePlayer((s) => s.setTheme),
    accent = usePlayer((s) => s.accent),
    setAccent = usePlayer((s) => s.setAccent),
    surfaceMaterial = usePlayer((s) => s.surfaceMaterial),
    setSurfaceMaterial = usePlayer((s) => s.setSurfaceMaterial),
    appearanceMode = usePlayer((s) => s.appearanceMode),
    setAppearanceMode = usePlayer((s) => s.setAppearanceMode),
    equalizer = usePlayer((s) => s.equalizer),
    equalizerPreset = usePlayer((s) => s.equalizerPreset),
    setEqualizer = usePlayer((s) => s.setEqualizer),
    setEqualizerPreset = usePlayer((s) => s.setEqualizerPreset),
    visualizerQuality = usePlayer((s) => s.visualizerQuality),
    setVisualizerQuality = usePlayer((s) => s.setVisualizerQuality),
    speed = usePlayer((s) => s.speed),
    setSpeed = usePlayer((s) => s.setSpeed),
    viz = usePlayer((s) => s.viz),
    setViz = usePlayer((s) => s.setViz),
    volume = usePlayer((s) => s.volume),
    setVolume = usePlayer((s) => s.setVolume),
    crossfade = usePlayer((s) => s.crossfade),
    setCrossfade = usePlayer((s) => s.setCrossfade);
  const accents = ["#ff7182", "#f39c6b", "#a7d78f", "#8dd6c7", "#b8a6ff"];
  return (
    <>
      <Heading page="settings" />
      <div className="settings-layout">
        <section className="settings-group">
          <div className="settings-title">
            <span className="overline">THE ROOM</span>
            <h2>Appearance</h2>
            <p>
              Choose a color atmosphere. Your selection is saved on this device.
            </p>
          </div>
          <div className="appearance-mode-row">
            <div>
              <b>Interface appearance</b>
              <small>Follow your system or choose a fixed mode</small>
            </div>
            <div
              className="appearance-mode-switch"
              role="group"
              aria-label="Interface appearance"
            >
              {(["system", "light", "dark"] as AppearanceMode[]).map((mode) => (
                <button
                  key={mode}
                  className={appearanceMode === mode ? "selected" : ""}
                  aria-pressed={appearanceMode === mode}
                  onClick={() => setAppearanceMode(mode)}
                >
                  {mode === "system"
                    ? "System"
                    : mode === "light"
                      ? "Light"
                      : "Dark"}
                </button>
              ))}
            </div>
          </div>
          {(["dark", "light"] as const).map((paletteMode) => (
            <section className="theme-palette-group" key={paletteMode}>
              <div className="theme-palette-heading">
                <span>
                  {paletteMode === "dark" ? "DARK PALETTES" : "LIGHT PALETTES"}
                </span>
                <small>
                  {paletteMode === "dark"
                    ? "Deep, low-glare tones"
                    : "Bright, high-clarity surfaces"}
                </small>
              </div>
              <div className="theme-options">
                {themes
                  .filter((candidate) => candidate.mode === paletteMode)
                  .map((t) => (
                    <button
                      key={t.id}
                      className={`theme-choice ${theme === t.id ? "chosen" : ""}`}
                      onClick={() => {
                        setTheme(t.id);
                        setAppearanceMode(t.mode);
                      }}
                      aria-pressed={theme === t.id}
                      title={`${t.name} ${t.mode} palette`}
                    >
                      <span
                        className="theme-preview"
                        style={{ background: t.swatches[0] }}
                      >
                        <i style={{ background: t.swatches[1] }} />
                        <b style={{ background: t.swatches[2] }} />
                      </span>
                      <span>{t.name}</span>
                      {theme === t.id && <Check size={14} />}
                    </button>
                  ))}
              </div>
            </section>
          ))}
          <div className="settings-row">
            <div>
              <b>Accent color</b>
              <small>Used for the active track and primary actions</small>
            </div>
            <div className="accent-options">
              {accents.map((c) => (
                <button
                  key={c}
                  aria-label={`Choose accent ${c}`}
                  className={`accent-dot ${accent === c ? "chosen" : ""}`}
                  style={{ background: c }}
                  aria-pressed={accent === c}
                  onClick={() => setAccent(c)}
                />
              ))}
            </div>
          </div>
          <div className="surface-material-block">
            <div className="settings-row-label">
              <b>Surface material</b>
              <small>Choose the finish used across panels and cards</small>
            </div>
            <div className="surface-material-options">
              {surfaceMaterials.map((material) => (
                <button
                  key={material.id}
                  className={`material-choice material-${material.id} ${surfaceMaterial === material.id ? "chosen" : ""}`}
                  onClick={() => setSurfaceMaterial(material.id)}
                  aria-pressed={surfaceMaterial === material.id}
                >
                  <span className="material-swatch" />
                  <b>{material.name}</b>
                  <small>{material.detail}</small>
                  {surfaceMaterial === material.id && <Check size={14} />}
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="settings-group">
          <div className="settings-title">
            <span className="overline">LISTENING</span>
            <h2>Playback &amp; sound</h2>
            <p>
              Personalize local playback, sound shaping, and the live
              visualizer.
            </p>
          </div>
          <div className="equalizer-panel">
            <div className="equalizer-title">
              <div>
                <b>Five-band equalizer</b>
                <small>Tailor the tone of your local recordings</small>
              </div>
              <span>{equalizerPreset.toUpperCase()}</span>
            </div>
            <div className="equalizer-presets" aria-label="Equalizer presets">
              {equalizerPresets.map((preset) => (
                <button
                  key={preset.name}
                  className={equalizerPreset === preset.name ? "selected" : ""}
                  title={preset.detail}
                  aria-pressed={equalizerPreset === preset.name}
                  onClick={() => setEqualizerPreset(preset.name, preset.bands)}
                >
                  {preset.name}
                </button>
              ))}
            </div>
            <div className="equalizer-bands">
              {equalizerBands.map((band, index) => (
                <label className="equalizer-band" key={band}>
                  <b>{band}</b>
                  <input
                    type="range"
                    min={-6}
                    max={6}
                    step={1}
                    value={equalizer[index] ?? 0}
                    aria-label={`${band} equalizer gain`}
                    onChange={(event) => {
                      const next = [...equalizer];
                      next[index] = Number(event.target.value);
                      setEqualizer(next);
                    }}
                  />
                  <small>{equalizer[index] ?? 0} dB</small>
                </label>
              ))}
            </div>
            <p className="equalizer-note">
              EQ is applied to audio in the installed desktop player. Browser
              preview controls do not produce audio.
            </p>
          </div>
          <SettingSelect
            title="Visualizer style"
            value={viz}
            options={["Spectrum", "Waveform"]}
            onChange={setViz}
          />
          <SettingSelect
            title="Visualizer quality"
            value={visualizerQuality}
            options={["efficient", "balanced", "high"]}
            onChange={(value) =>
              setVisualizerQuality(value as "efficient" | "balanced" | "high")
            }
          />
          <SettingRange
            title="Default volume"
            value={volume}
            min={0}
            max={100}
            onChange={setVolume}
            suffix="%"
          />
          <SettingSelect
            title="Playback speed"
            value={`${speed}×`}
            options={["0.8×", "1×", "1.1×", "1.2×"]}
            onChange={(value) => setSpeed(Number(value.replace("×", "")))}
          />
          <div className="crossfade-block">
            <label className="settings-row-label">
              <b>Crossfade</b>
              <small>Fade between recordings for a continuous listen</small>
            </label>
            <div className="crossfade-control">
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={crossfade.enabled}
                  onChange={(event) =>
                    setCrossfade({ ...crossfade, enabled: event.target.checked })
                  }
                />
                <span className="toggle-track" />
              </label>
              <div
                className="crossfade-slider"
                style={{ "--range-fill": `${(crossfade.seconds / 12) * 100}%` } as CSSProperties}
              >
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={crossfade.seconds}
                  disabled={!crossfade.enabled}
                  aria-label="Crossfade seconds"
                  onChange={(event) =>
                    setCrossfade({ ...crossfade, seconds: Number(event.target.value) })
                  }
                />
                <b className="range-value">{crossfade.seconds}s</b>
              </div>
            </div>
          </div>
        </section>
        <section className="settings-group">
          <div className="settings-title">
            <span className="overline">PRIVATE BY DESIGN</span>
            <h2>Local library</h2>
            <p>
              IslamicLib is designed around recordings already on this device.
              It has no online music catalog.
            </p>
          </div>
          <div className="adapter-status">
            <span className="status-dot" />
            <div>
              <b>
                {isNativeDesktop
                  ? "Desktop audio ready"
                  : "Desktop playback required"}
              </b>
              <small>
                {isNativeDesktop
                  ? "Folder scanning and audio playback stay on this device."
                  : "The browser preview does not access local folders or output audio."}
              </small>
            </div>
            <span className="adapter-tag">
              {isNativeDesktop ? "ON DEVICE" : "PREVIEW"}
            </span>
          </div>
        </section>
      </div>
    </>
  );
}
function SettingSelect({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="settings-row">
      <span>
        <b>{title}</b>
        <small>Saved on this device</small>
      </span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}
function SettingRange({
  title,
  value,
  min,
  max,
  onChange,
  suffix,
}: {
  title: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  suffix: string;
}) {
  return (
    <label className="settings-row">
      <span>
        <b>{title}</b>
        <small>Saved locally in player preferences</small>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={
          {
            "--range-fill": `${((value - min) / (max - min)) * 100}%`,
          } as CSSProperties
        }
      />
      <b className="range-value">
        {value}
        {suffix}
      </b>
    </label>
  );
}
function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <div className="empty-glyph">
        <Disc3 size={24} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}
export function Pages({ onImportFolder }: { onImportFolder: () => void }) {
  const page = usePlayer((state) => state.page);
  const libraryCount = usePlayer((state) => state.tracks.length);
  return (
    <div data-library-count={libraryCount}>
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
        <StatsPage />
      ) : (
        <SettingsPage />
      )}
    </div>
  );
}
