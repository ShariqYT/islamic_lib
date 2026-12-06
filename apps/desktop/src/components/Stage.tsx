import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Disc3,
  Download,
  Folder,
  Globe,
  Heart,
  Home,
  Library,
  ListMusic,
  Mic2,
  MoonStar,
  Search,
  Settings,
  Clock3,
  Music4,
  User,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { navLabelKey, t } from "../lib/i18n";
import { tracks as allTracks } from "../data/tracks";
import { WindowChrome } from "./WindowChrome";
import { NowPlayingDeck } from "./NowPlayingDeck";
import type { PageId } from "../types";

interface NavItem {
  id: PageId;
  label: string;
  icon: typeof Home;
  countKey?: keyof Counts;
}
interface Counts {
  home: number;
  library: number;
  albums: number;
  reciters: number;
  playlists: number;
  favorites: number;
  recent: number;
  folders: number;
  downloads: number;
}

const browse: NavItem[] = [
  { id: "home", label: "Listening room", icon: Home, countKey: "home" },
  { id: "online", label: "Online catalog", icon: Globe },
  { id: "library", label: "All recordings", icon: Library, countKey: "library" },
];
const worshipNav: NavItem[] = [
  { id: "quran", label: "Qur'an", icon: BookOpen },
  { id: "worship", label: "Prayer & dhikr", icon: MoonStar },
];
const collections: NavItem[] = [
  { id: "albums", label: "Albums", icon: Disc3, countKey: "albums" },
  { id: "reciters", label: "Reciters", icon: Mic2, countKey: "reciters" },
  { id: "playlists", label: "Playlists", icon: ListMusic, countKey: "playlists" },
];
const saved: NavItem[] = [
  { id: "favorites", label: "Favorites", icon: Heart, countKey: "favorites" },
  { id: "recent", label: "Recently played", icon: Clock3, countKey: "recent" },
  { id: "downloads", label: "Downloads", icon: Download, countKey: "downloads" },
];
const device: NavItem[] = [{ id: "folders", label: "Folders", icon: Folder, countKey: "folders" }];

export function Stage({
  children,
  onSearch,
}: {
  children: React.ReactNode;
  onSearch: () => void;
}) {
  const page = usePlayer((s) => s.page);
  const setPage = usePlayer((s) => s.setPage);
  const storeTracks = usePlayer((s) => s.tracks);
  const favorites = usePlayer((s) => s.favorites);
  const playlists = usePlayer((s) => s.playlists);
  const folders = usePlayer((s) => s.folders);
  const recentIds = usePlayer((s) => s.recentIds);
  const currentId = usePlayer((s) => s.currentId);
  const uiLanguage = usePlayer((s) => s.uiLanguage);
  const downloads = usePlayer((s) => s.downloads);
  const unreadNotifications = usePlayer((s) => s.unreadNotifications);
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const navigate = useNavigate();
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous);

  // Dynamic counts for the sidebar — updated live as the library changes.
  const counts = useMemo<Counts>(() => {
    const list = storeTracks.length ? storeTracks : allTracks;
    return {
      home: list.length,
      library: list.length,
      albums: new Set(list.map((t) => t.album)).size,
      reciters: new Set(list.map((t) => t.reciter)).size,
      playlists: playlists.length,
      favorites: favorites.length,
      recent: recentIds.length,
      folders: folders.length,
      downloads: Object.keys(downloads).length,
    };
  }, [storeTracks, favorites, playlists, folders, recentIds, downloads]);

  const currentTrack = useMemo(
    () => (storeTracks.length ? storeTracks : allTracks).find((t) => t.id === currentId) ?? null,
    [storeTracks, currentId],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onSearch();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === "z" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const state = usePlayer.getState();
        if (state.zenMode) return; // ZenMode registers its own exit keys
        e.preventDefault();
        state.toggleZenMode();
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      } else if (e.code === "ArrowRight" && e.shiftKey) {
        e.preventDefault();
        next();
      } else if (e.code === "ArrowLeft" && e.shiftKey) {
        e.preventDefault();
        previous();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSearch, toggle, next, previous]);

  const go = (id: PageId) => {
    setPage(id);
    navigate(`/${id}`);
  };

  const renderItem = (item: NavItem) => (
    <button
      key={item.id}
      className={`sidebar-item ${page === item.id ? "active" : ""}`}
      onClick={() => go(item.id)}
      aria-label={item.label}
      aria-current={page === item.id ? "page" : undefined}
    >
      <span className="sidebar-item-icon">
        <item.icon size={18} strokeWidth={1.9} />
      </span>
      <span className="sidebar-item-label">{t(navLabelKey[item.id], uiLanguage)}</span>
      {item.countKey !== undefined && counts[item.countKey] > 0 && (
        <span className="sidebar-item-count">{counts[item.countKey]}</span>
      )}
    </button>
  );

  const renderSection = (title: string, items: NavItem[]) => (
    <div className="sidebar-section">
      <span className="sidebar-section-title">{title}</span>
      <div className="sidebar-section-items">{items.map(renderItem)}</div>
    </div>
  );

  return (
    <div className="app">
      <WindowChrome />
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark">
            <img src="/brand/islamiclib-mark.svg" alt="" draggable={false} />
          </div>
          <div className="sidebar-brand-text">
            <b>IslamicLib</b>
            <small>Nasheed Player</small>
          </div>
        </div>

        <button className="sidebar-search" onClick={onSearch}>
          <Search size={16} />
          <span>Search recordings…</span>
          <kbd>K</kbd>
        </button>

        <nav className="sidebar-nav">
          {renderSection("Browse", browse)}
          {renderSection("Worship", worshipNav)}
          {renderSection("Collections", collections)}
          {renderSection("Saved", saved)}
          {renderSection("Device", device)}
        </nav>

        <div className="sidebar-insights">
          <button
            className={`sidebar-item ${page === "stats" ? "active" : ""}`}
            onClick={() => go("stats")}
            aria-label="Listening insights"
            aria-current={page === "stats" ? "page" : undefined}
          >
            <span className="sidebar-item-icon">
              <BarChart3 size={18} strokeWidth={1.9} />
            </span>
            <span className="sidebar-item-label">{t("nav.stats", uiLanguage)}</span>
          </button>
        </div>

        {currentTrack && (
          <button
            className="sidebar-now"
            onClick={() => usePlayer.getState().setExpanded(true)}
            title="Open full-screen player"
          >
            <span className="sidebar-now-art">
              <Music4 size={14} />
            </span>
            <span className="sidebar-now-meta">
              <b>{currentTrack.title}</b>
              <small>{currentTrack.reciter}</small>
            </span>
          </button>
        )}

        <button
          className={`sidebar-item sidebar-item-foot ${page === "account" ? "active" : ""}`}
          onClick={() => go("account")}
          aria-label={signedInEmail ? "Your account" : "Sign in to IslamicLib"}
          aria-current={page === "account" ? "page" : undefined}
        >
          <span className="sidebar-item-icon">
            <User size={18} strokeWidth={1.9} />
          </span>
          <span className="sidebar-item-label">{signedInEmail ? "Account" : "Sign in"}</span>
          {unreadNotifications > 0 && (
            <span className="sidebar-item-count" aria-label={`${unreadNotifications} unread notifications`}>{unreadNotifications}</span>
          )}
        </button>

        <button
          className={`sidebar-item sidebar-item-foot ${page === "settings" ? "active" : ""}`}
          onClick={() => go("settings")}
          aria-label="Settings"
          aria-current={page === "settings" ? "page" : undefined}
        >
          <span className="sidebar-item-icon">
            <Settings size={18} strokeWidth={1.9} />
          </span>
          <span className="sidebar-item-label">{t("nav.settings", uiLanguage)}</span>
        </button>
      </aside>

      <main className="canvas">
        <div className="canvas-scroll">
          <div className="canvas-inner">
            <div className="canvas-meta-bar">
              <span className="overline">
                {counts.library} RECORDINGS · {counts.favorites} SAVED ·{" "}
                {counts.albums} ALBUMS
              </span>
              <button className="btn btn-ghost btn-sm" onClick={onSearch}>
                <Search size={14} /> Search
              </button>
            </div>
            {children}
          </div>
        </div>
      </main>
      <NowPlayingDeck />
    </div>
  );
}
