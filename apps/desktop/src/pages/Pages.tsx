import { useMemo, useState, type CSSProperties } from "react";
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleHelp,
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
import type { PageId, ThemeId, Track } from "../types";
import { TrackCard, TrackShelf, TrackTable } from "../components/Media";
import { Artwork } from "../components/Artwork";
import { isNativeDesktop } from "../services/adapters";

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
    error = usePlayer((s) => s.libraryError);
  if (!available.length)
    return (
      <>
        <Heading page="home" />
        <div className="empty-state">
          <div className="empty-glyph">
            <Disc3 size={24} />
          </div>
          <h2>
            {loading
              ? "Indexing your music folder"
              : "Your listening room is ready"}
          </h2>
          <p>
            {error ??
              (loading
                ? "Reading audio metadata from your local collection."
                : "Add a music folder to build your local library. Audio stays on this device.")}
          </p>
          <button
            className="primary-button"
            disabled={loading || !isNativeDesktop}
            onClick={onImportFolder}
          >
            <FolderPlus size={15} />
            {isNativeDesktop ? "Choose music folder" : "Open demo library"}
          </button>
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
            <Sparkles size={13} />{" "}
            {isNativeDesktop
              ? "YOUR LOCAL LIBRARY"
              : "A LISTENING NOTE · SAMPLE"}
          </span>
          <h2>
            {isNativeDesktop ? (
              <>
                Made for
                <br />
                <em>stillness.</em>
              </>
            ) : (
              <>
                Return to
                <br />
                <em>stillness.</em>
              </>
            )}
          </h2>
          <p>
            {isNativeDesktop
              ? "Your recordings, ready when you are."
              : "A small collection for the moments between everything else."}
          </p>
          <div className="hero-actions">
            <button
              className="primary-button"
              onClick={() => play(spotlight.id)}
            >
              <Play size={15} fill="currentColor" /> Play{" "}
              {isNativeDesktop ? "first track" : "sample"}
            </button>
            <span>
              {available.length}{" "}
              {isNativeDesktop ? "local recordings" : "demo recordings"}
            </span>
          </div>
        </div>
        <div className="hero-art-stack">
          <Artwork track={spotlight} size="large" />
          <span className="hero-art-label">
            {spotlight.album}
            <br />
            <i>{isNativeDesktop ? "ON THIS DEVICE" : "DEMO COLLECTION"}</i>
          </span>
        </div>
        <div className="hero-index">
          01 <i>/</i> {String(Math.max(available.length, 1)).padStart(2, "0")}
        </div>
      </section>
      {!isNativeDesktop && (
        <div className="continue-strip">
          <div className="continue-label">
            <span className="overline">CONTINUE LISTENING · DEMO</span>
            <b>Explore sample recordings</b>
          </div>
          {available.slice(0, 3).map((t) => (
            <button
              className="continue-item"
              key={t.id}
              onClick={() => play(t.id)}
            >
              <Artwork track={t} size="small" />
              <span>
                <b>{t.title}</b>
                <small>{t.reciter}</small>
                <i>
                  <span style={{ width: `${(t.progress ?? 0.12) * 100}%` }} />
                </i>
              </span>
              <Play size={14} />
            </button>
          ))}
        </div>
      )}
      <TrackShelf
        title={isNativeDesktop ? "Your collection" : "Recently added · Demo"}
        items={available.slice(0, 4)}
        action={() => setPage("library")}
      />
      <div className="home-bottom-grid">
        <section className="listening-note">
          <span className="overline">
            {isNativeDesktop ? "LOCAL-FIRST AUDIO" : "A NOTE ON THIS PREVIEW"}
          </span>
          <h3>
            {isNativeDesktop
              ? "Your files remain in their original folders."
              : "Every name and title here is sample content."}
          </h3>
          <p>
            {isNativeDesktop
              ? "This player reads supported metadata and streams files locally. Importing a folder does not move or modify your audio files."
              : "The browser preview uses fictional sample recordings. Playback controls here are for exploring the interface, not real audio."}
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
        <span>
          {items.length}{" "}
          {isNativeDesktop ? "local recordings" : "sample recordings"}
        </span>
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
    const first = items[0]!;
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
            <span className="overline">SAMPLE RELEASE · {first.year}</span>
            <h2>{selected.replace(" · Demo", "")}</h2>
            <p>
              {first.reciter} · {items.length} demonstration recordings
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
              <b>{album.replace(" · Demo", "")}</b>
              <small>
                {t.reciter} <i /> {list.length} tracks
              </small>
              <span className="album-year">
                {t.year} <span>· SAMPLE RELEASE</span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
function RecitersPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const names = [...new Set(tracks.map((t) => t.reciter))];
  if (selected) {
    const items = tracks.filter((t) => t.reciter === selected);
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
            <span className="overline">FICTIONAL DEMO PROFILE</span>
            <h2>{selected}</h2>
            <p>
              This profile is sample content for previewing the interface. It is
              not a real biography or an authenticated artist page.
            </p>
            <button
              className="primary-button"
              onClick={() => usePlayer.getState().play(items[0]!.id)}
            >
              <Play size={15} fill="currentColor" /> Play sample collection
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
      <div className="notice-line">
        <CircleHelp size={15} /> Every reciter in this view is fictional sample
        data. No biographies are implied.
      </div>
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
                <small>Sample profile · {list.length} recordings</small>
                <span>
                  {[...new Set(list.map((t) => t.album))].length} demo
                  collections
                </span>
              </div>
              <ArrowUpRight size={15} />
            </button>
          );
        })}
      </div>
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
          <Artwork
            track={
              tracks.find((t) => t.id === activeTracks[0]?.id) ?? tracks[0]!
            }
          />
          <div>
            <span className="overline">
              YOUR COLLECTION · {activeTracks.length} RECORDINGS
            </span>
            <h2>{selected.name}</h2>
            <p>Personal playlist · local demo state</p>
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
            text="Add a sample recording from the list below."
          />
        )}
        <section className="shelf">
          <div className="section-heading">
            <div>
              <span className="overline">ADD TO THIS PLAYLIST</span>
              <h2>Sample recordings</h2>
            </div>
          </div>
          <TrackTable
            items={tracks.filter((t) => !selected.ids.includes(t.id))}
            onAdd={(t) => add(selected.id, t.id)}
          />
        </section>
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
          title="A fresh page"
          text="Create a playlist and add sample recordings from the library."
        />
      ) : (
        <div className="playlist-grid">
          {playlists.map((p, i) => {
            const t =
              tracks.find((item) => item.id === p.ids[0]) ??
              tracks[i % tracks.length]!;
            return (
              <article className="playlist-card" key={p.id}>
                <button
                  className="playlist-art"
                  onClick={() => setActive(p.id)}
                >
                  <Artwork track={t} />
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
      <section className="shelf">
        <div className="section-heading">
          <div>
            <span className="overline">ADD SOMETHING TO A COLLECTION</span>
            <h2>Sample recordings</h2>
          </div>
          <span className="muted-small">Choose a playlist to add tracks</span>
        </div>
        <TrackTable
          items={tracks.slice(0, 5)}
          onAdd={addFirst ? (t) => add(addFirst, t.id) : undefined}
        />
      </section>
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
          {isNativeDesktop ? "Add folder" : "Native folder access"}
        </button>
      </Heading>
      {error && <div className="notice-line">{error}</div>}
      <div className="folder-preview">
        <div className="folder-icon">
          <Music2 size={22} />
        </div>
        <div>
          <b>{isNativeDesktop ? "Local audio folders" : "Browser preview"}</b>
          <p>
            {isNativeDesktop
              ? "Folders are indexed locally. Audio files remain where they are; removing a folder from the list does not delete files."
              : "Folder scanning is available inside the Tauri desktop application. This browser preview uses sample data."}
          </p>
          <span className="adapter-tag">
            {isNativeDesktop
              ? `${allTracks.length} TRACKS INDEXED`
              : "NATIVE APP REQUIRED"}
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
      {!isNativeDesktop && (
        <TrackShelf title="Demo library preview" items={tracks.slice(0, 4)} />
      )}
    </>
  );
}
const themes: { id: ThemeId; name: string; swatches: string[] }[] = [
  {
    id: "midnight",
    name: "Midnight",
    swatches: ["#101013", "#1c1b23", "#b8a6ff"],
  },
  {
    id: "obsidian",
    name: "Obsidian",
    swatches: ["#090a0b", "#17191b", "#c5c9cc"],
  },
  { id: "aurora", name: "Aurora", swatches: ["#0b1214", "#142323", "#8dd6c7"] },
  { id: "dune", name: "Dune", swatches: ["#211c17", "#30271f", "#d4ad78"] },
  { id: "paper", name: "Paper", swatches: ["#f2efe9", "#fffdf9", "#7563a8"] },
];
function SettingsPage() {
  const theme = usePlayer((s) => s.theme),
    setTheme = usePlayer((s) => s.setTheme),
    accent = usePlayer((s) => s.accent),
    setAccent = usePlayer((s) => s.setAccent),
    speed = usePlayer((s) => s.speed),
    setSpeed = usePlayer((s) => s.setSpeed),
    viz = usePlayer((s) => s.viz),
    setViz = usePlayer((s) => s.setViz),
    volume = usePlayer((s) => s.volume),
    setVolume = usePlayer((s) => s.setVolume);
  const accents = ["#b8a6ff", "#e2b87d", "#8dd6c7", "#e79599", "#91b8e8"];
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
          <div className="theme-options">
            {themes.map((t) => (
              <button
                key={t.id}
                className={`theme-choice ${theme === t.id ? "chosen" : ""}`}
                onClick={() => setTheme(t.id)}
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
                  onClick={() => setAccent(c)}
                />
              ))}
            </div>
          </div>
        </section>
        <section className="settings-group">
          <div className="settings-title">
            <span className="overline">LISTENING</span>
            <h2>Playback</h2>
            <p>
              {isNativeDesktop
                ? "Playback settings apply to the local audio element. Unsupported engine features are not exposed."
                : "Playback is a frontend-only demo; no audio is played."}
            </p>
          </div>
          <SettingSelect
            title="Visualization style"
            value={viz}
            options={["Demo bars", "Minimal wave", "Soft spectrum"]}
            onChange={setViz}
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
            onChange={(v) => setSpeed(Number(v.replace("×", "")))}
          />
        </section>
        <section className="settings-group">
          <div className="settings-title">
            <span className="overline">ABOUT THIS BUILD</span>
            <h2>Frontend preview</h2>
            <p>
              {isNativeDesktop
                ? "Local file playback is connected through the Tauri loopback media service. Library scan runs on the device."
                : "All recordings and artists here are demonstration content. Playback controls animate the interface only; no audio is played."}
            </p>
          </div>
          <div className="adapter-status">
            <span className="status-dot" />
            <div>
              <b>
                {isNativeDesktop
                  ? "Tauri desktop services"
                  : "Frontend demo adapters"}
              </b>
              <small>
                {isNativeDesktop
                  ? "Local file and folder commands available"
                  : "Native services are not active in this browser"}
              </small>
            </div>
            <span className="adapter-tag">
              {isNativeDesktop ? "LOCAL" : "DEMO MODE"}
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
  onChange: (s: string) => void;
}) {
  return (
    <label className="settings-row">
      <span>
        <b>{title}</b>
        <small>Saved locally in this frontend</small>
      </span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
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
  onChange: (n: number) => void;
  suffix: string;
}) {
  return (
    <label className="settings-row">
      <span>
        <b>{title}</b>
        <small>Frontend preference</small>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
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
  const page = usePlayer((s) => s.page);
  const libraryCount = usePlayer((s) => s.tracks.length);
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
      ) : (
        <SettingsPage />
      )}
    </div>
  );
}
/* */
