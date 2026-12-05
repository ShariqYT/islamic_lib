import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Command,
  CornerDownLeft,
  Disc3,
  Headphones,
  Heart,
  Home,
  ListMusic,
  Pause,
  Play,
  Search,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { Shell } from "./components/Shell";
import { NativeAudio } from "./components/NativeAudio";
import { PlayerOverlays, QueueDrawer } from "./components/PlayerBar";
import { Pages } from "./pages/Pages";
import { tracks } from "./data/tracks";
import { isNativeDesktop, nativeLibraryService } from "./services/adapters";
import { usePlayer } from "./stores/player";
import type { PageId, ThemeId } from "./types";

const routePages: PageId[] = [
  "home",
  "library",
  "albums",
  "reciters",
  "playlists",
  "favorites",
  "recent",
  "stats",
  "folders",
  "settings",
];
const pageCommands: { id: PageId; title: string; icon: typeof Home }[] = [
  { id: "home", title: "Go to listening room", icon: Home },
  { id: "library", title: "Browse all nasheeds", icon: Disc3 },
  { id: "albums", title: "Browse albums", icon: Disc3 },
  { id: "reciters", title: "Browse reciters", icon: Headphones },
  { id: "playlists", title: "Open playlists", icon: ListMusic },
  { id: "favorites", title: "Open favorites", icon: Heart },
  { id: "stats", title: "View listening insights", icon: BarChart3 },
  { id: "settings", title: "Open settings", icon: Settings },
];
const themeCommands: { id: ThemeId; title: string }[] = [
  "watermelon",
  "midnight",
  "obsidian",
  "aurora",
  "dune",
  "paper",
  "rose",
  "ocean",
  "amethyst",
  "forest",
  "mist",
  "ivory",
  "rose-light",
  "indigo",
  "ember",
  "mint",
].map((id) => ({
  id: id as ThemeId,
  title: `${id[0]!.toUpperCase()}${id.slice(1)} theme`,
}));

export function App() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState("");
  const page = usePlayer((s) => s.page);
  const libraryTracks = usePlayer((s) => s.tracks);
  const accent = usePlayer((s) => s.accent);
  const theme = usePlayer((s) => s.theme);
  const surfaceMaterial = usePlayer((s) => s.surfaceMaterial);
  const appearanceMode = usePlayer((s) => s.appearanceMode);
  const setTheme = usePlayer((s) => s.setTheme);
  const tick = usePlayer((s) => s.tick);
  const queueOpen = usePlayer((s) => s.queueOpen);
  const playerExpanded = usePlayer((s) => s.expanded);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isNativeDesktop) return;
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [tick]);
  useEffect(() => {
    const id = location.pathname.split("/").filter(Boolean)[0] as
      PageId | undefined;
    if (id && routePages.includes(id) && id !== page)
      usePlayer.getState().setPage(id);
  }, [location.pathname, page]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.material = surfaceMaterial;
    document.documentElement.dataset.native = String(isNativeDesktop);
    document.documentElement.style.setProperty("--accent", accent);
  }, [theme, accent, surfaceMaterial]);
  useEffect(() => {
    const root = document.documentElement;
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const applyMode = () => {
      root.dataset.mode =
        appearanceMode === "system"
          ? preference.matches
            ? "dark"
            : "light"
          : appearanceMode;
    };
    applyMode();
    if (appearanceMode === "system")
      preference.addEventListener("change", applyMode);
    return () => preference.removeEventListener("change", applyMode);
  }, [appearanceMode]);
  useEffect(() => {
    const listener = (event: Event) => {
      setToast((event as CustomEvent<string>).detail);
      window.setTimeout(() => setToast(""), 4500);
    };
    window.addEventListener("nasheed-toast", listener);
    return () => window.removeEventListener("nasheed-toast", listener);
  }, []);
  useEffect(() => {
    // Keep WebView/browser commands out of the player; tracks own the custom menu.
    const suppressBrowserMenu = (event: MouseEvent) => event.preventDefault();
    window.addEventListener("contextmenu", suppressBrowserMenu);
    return () => window.removeEventListener("contextmenu", suppressBrowserMenu);
  }, []);

  const importFolder = useCallback(async (path?: string) => {
    if (!isNativeDesktop) return;
    const setLoading = usePlayer.getState().setLibraryLoading;
    setLoading(true);
    usePlayer.getState().setLibraryError(null);
    try {
      const folder = path ?? (await nativeLibraryService.pickFolder());
      if (!folder) {
        setLoading(false);
        return;
      }
      const found = await nativeLibraryService.scanFolder(folder);
      const state = usePlayer.getState();
      const merged = new Map(state.tracks.map((track) => [track.id, track]));
      found.forEach((track) => merged.set(track.id, track));
      state.setFolders([...new Set([...state.folders, folder])]);
      state.setTracks([...merged.values()]);
      setToast(
        `Indexed ${found.length} local recording${found.length === 1 ? "" : "s"}.`,
      );
    } catch (error) {
      usePlayer
        .getState()
        .setLibraryError(
          error instanceof Error ? error.message : String(error),
        );
    }
  }, []);
  const rescan = useCallback(async () => {
    if (!isNativeDesktop) return;
    const state = usePlayer.getState();
    state.setLibraryLoading(true);
    state.setLibraryError(null);
    try {
      const roots = state.folders.length
        ? state.folders
        : [await nativeLibraryService.defaultMusicFolder()].filter(
            (path): path is string => !!path,
          );
      const lists = await Promise.all(
        roots.map((path) => nativeLibraryService.scanFolder(path)),
      );
      const unique = new Map(lists.flat().map((track) => [track.id, track]));
      state.setFolders(roots);
      state.setTracks([...unique.values()]);
    } catch (error) {
      state.setLibraryError(
        error instanceof Error ? error.message : String(error),
      );
    }
  }, []);
  useEffect(() => {
    if (!isNativeDesktop) return;
    void rescan();
  }, [rescan]);
  const openPalette = useCallback(() => setPaletteOpen(true), []);

  return (
    <>
      <NativeAudio />
      <Shell onSearch={openPalette}>
        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            className="page-transition"
            initial={{ opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.18 }}
          >
            <Pages onImportFolder={() => void importFolder()} />
          </motion.div>
        </AnimatePresence>
      </Shell>
      <PlayerOverlays />
      {queueOpen && !playerExpanded && (
        <QueueDrawer onClose={() => usePlayer.getState().setQueueOpen(false)} />
      )}
      <CommandPalette
        open={paletteOpen}
        close={() => setPaletteOpen(false)}
        allTracks={libraryTracks}
        onNavigate={(id) => {
          usePlayer.getState().setPage(id);
          navigate(`/${id}`);
        }}
        onTheme={(id) => setTheme(id)}
      />
      <AnimatePresence>
        {toast && (
          <motion.div
            className="app-toast"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function CommandPalette({
  open,
  close,
  onNavigate,
  onTheme,
  allTracks,
}: {
  open: boolean;
  close: () => void;
  onNavigate: (id: PageId) => void;
  onTheme: (id: ThemeId) => void;
  allTracks: typeof tracks;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const current = usePlayer((s) => s.currentId);
  const play = usePlayer((s) => s.play);
  const toggle = usePlayer((s) => s.toggle);
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const favs = usePlayer((s) => s.favorites);
  const commands = useMemo(() => {
    const q = query.toLowerCase().trim();
    const pages = pageCommands
      .filter((x) => x.title.toLowerCase().includes(q) || x.id.includes(q))
      .map((x) => ({
        kind: "page" as const,
        title: x.title,
        detail: "Navigate",
        icon: x.icon,
        id: x.id,
      }));
    const themes = themeCommands
      .filter((x) => x.title.toLowerCase().includes(q))
      .map((x) => ({
        kind: "theme" as const,
        title: x.title,
        detail: "Appearance",
        icon: Sparkles,
        id: x.id,
      }));
    const found = allTracks
      .filter((t) =>
        `${t.title} ${t.reciter} ${t.album}`.toLowerCase().includes(q),
      )
      .slice(0, 6)
      .map((t) => ({
        kind: "track" as const,
        title: t.title,
        detail: t.reciter,
        icon: Disc3,
        id: t.id,
      }));
    const actions = current
      ? [
          {
            kind: "action" as const,
            title: "Play or pause playback",
            detail: isNativeDesktop
              ? "Local audio"
              : "Unavailable in browser preview",
            icon: usePlayer.getState().playing ? Pause : Play,
            id: "play",
          },
          {
            kind: "action" as const,
            title: favs.includes(current)
              ? "Remove current from favorites"
              : "Favorite current track",
            detail: "Playback",
            icon: Heart,
            id: "favorite",
          },
        ].filter((x) => !q || x.title.toLowerCase().includes(q))
      : [];
    return [...found, ...pages, ...themes, ...actions];
  }, [query, current, favs, allTracks]);
  useEffect(() => {
    setQuery("");
    setActive(0);
  }, [open]);
  const run = (command: (typeof commands)[number] | undefined) => {
    if (!command) return;
    if (command.kind === "page") onNavigate(command.id as PageId);
    if (command.kind === "theme") onTheme(command.id as ThemeId);
    if (command.kind === "track") play(command.id);
    if (command.kind === "action") {
      if (command.id === "play") toggle();
      else toggleFavorite(current);
    }
    close();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => Math.min(i + 1, commands.length - 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
      }
      if (e.key === "Enter") {
        e.preventDefault();
        run(commands[active]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, commands, active]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <motion.div
            className="command-palette"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
          >
            <div className="palette-input">
              <Search size={18} />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Find a recording, page, or theme…"
              />
              <kbd>ESC</kbd>
              <button
                className="icon-button"
                onClick={close}
                aria-label="Close search"
              >
                <X size={17} />
              </button>
            </div>
            <div className="palette-results">
              {commands.length ? (
                commands.map((c, i) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={`${c.kind}-${c.id}`}
                      className={`palette-result ${active === i ? "active" : ""}`}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => run(c)}
                    >
                      <span className="result-icon">
                        <Icon size={16} />
                      </span>
                      <span>
                        <b>{c.title}</b>
                        <small>{c.detail}</small>
                      </span>
                      {i === active ? (
                        <CornerDownLeft size={14} />
                      ) : (
                        <ArrowRight size={14} />
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="palette-empty">
                  No matching recordings or commands.
                </div>
              )}
            </div>
            <div className="palette-footer">
              <span>
                <Command size={12} /> K <i>to search from anywhere</i>
              </span>
              <span>SEARCH STAYS ON THIS DEVICE</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
