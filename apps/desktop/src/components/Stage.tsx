import { useEffect, useMemo, useRef, type ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  ChevronsLeft,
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
  User,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { isNativeDesktop } from "../services/adapters";
import { navLabelKey, t } from "../lib/i18n";
import { tracks as allTracks } from "../data/tracks";
import { offlineTracks } from "../lib/library";
import { WindowChrome } from "./WindowChrome";
import { toggleFullscreen } from "../services/windowState";
import { BottomPlayer } from "./BottomPlayer";
import { HintTooltip } from "./ui/tooltip";
import { Avatar } from "./Avatar";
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
  const reduceMotion = useReducedMotion();
  const page = usePlayer((s) => s.page);
  const setPage = usePlayer((s) => s.setPage);
  const storeTracks = usePlayer((s) => s.tracks);
  const favorites = usePlayer((s) => s.favorites);
  const playlists = usePlayer((s) => s.playlists);
  const folders = usePlayer((s) => s.folders);
  const recentIds = usePlayer((s) => s.recentIds);
  const uiLanguage = usePlayer((s) => s.uiLanguage);
  const downloads = usePlayer((s) => s.downloads);
  const unreadNotifications = usePlayer((s) => s.unreadNotifications);
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const collapsed = usePlayer((s) => s.sidebarCollapsed);
  const toggleSidebar = usePlayer((s) => s.toggleSidebar);
  const accountAvatar = usePlayer((s) => s.accountAvatar);
  const accountName = usePlayer((s) => s.accountName);
  const navigate = useNavigate();
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous);

  // Dynamic counts for the sidebar — updated live as the library changes.
  const counts = useMemo<Counts>(() => {
    const list = storeTracks.length ? storeTracks : allTracks;
    // Sidebar badges count local content; online streams stay on the catalog.
    const local = offlineTracks(list);
    const localIds = new Set(local.map((t) => t.id));
    return {
      home: local.length,
      library: local.length,
      albums: new Set(local.map((t) => t.album)).size,
      reciters: new Set(local.map((t) => t.reciter)).size,
      playlists: playlists.length,
      favorites: favorites.filter((id) => localIds.has(id)).length,
      recent: recentIds.filter((id) => localIds.has(id)).length,
      folders: folders.length,
      downloads: Object.keys(downloads).length,
    };
  }, [storeTracks, favorites, playlists, folders, recentIds, downloads]);

  const lastVolumeRef = useRef(60);
  useEffect(() => {
    const seekBy = (deltaSeconds: number) => {
      const state = usePlayer.getState();
      const track = state.tracks.find((item) => item.id === state.currentId);
      const duration = track?.duration ?? 0;
      if (duration <= 0) return;
      const base = state.elapsedFloat ?? state.elapsed;
      const target = Math.min(duration, Math.max(0, base + deltaSeconds));
      if (isNativeDesktop) {
        window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: target }));
      }
      usePlayer.setState({ elapsed: Math.floor(target), elapsedFloat: target });
    };

    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      // F12 (alias F11) — complete full screen, taskbar included. Works even
      // while typing; it's a window-level mode, not an app action.
      if (e.key === "F12" || e.key === "F11") {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === "k") {
        e.preventDefault();
        onSearch();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const state = usePlayer.getState();
      const modified = e.ctrlKey || e.metaKey || e.altKey;

      // "?" opens the shortcut guide regardless of modifiers
      if (e.key === "?") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("nasheed-toggle-shortcuts"));
        return;
      }
      if (modified) return;

      if (e.code === "Space") {
        e.preventDefault();
        toggle();
        return;
      }
      switch (key) {
        case "arrowright":
          e.preventDefault();
          if (e.shiftKey) next();
          else seekBy(5);
          return;
        case "arrowleft":
          e.preventDefault();
          if (e.shiftKey) previous();
          else seekBy(-5);
          return;
        case "arrowup":
          e.preventDefault();
          state.setVolume(Math.min(100, state.volume + 5));
          return;
        case "arrowdown":
          e.preventDefault();
          state.setVolume(Math.max(0, state.volume - 5));
          return;
        case "m": {
          if (state.volume > 0) {
            lastVolumeRef.current = state.volume;
            state.setVolume(0);
          } else {
            state.setVolume(lastVolumeRef.current || 60);
          }
          return;
        }
        case "s":
          state.toggleShuffle();
          return;
        case "r":
          state.cycleRepeat();
          return;
        case "f":
          if (state.currentId) state.toggleFavorite(state.currentId);
          return;
        case "c":
          window.dispatchEvent(new CustomEvent("nasheed-toggle-connect"));
          return;
        case "e":
          window.dispatchEvent(new CustomEvent("nasheed-toggle-eq"));
          return;
        case "q":
          state.setQueueOpen(!state.queueOpen);
          if (!state.queueOpen) state.setExpanded(true);
          return;
        case "z":
          if (state.zenMode) return; // ZenMode registers its own exit keys
          e.preventDefault();
          state.toggleZenMode();
          return;
        default:
          return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSearch, toggle, next, previous]);

  const tip = (label: string, node: ReactElement) =>
    collapsed ? <HintTooltip label={label} side="right">{node}</HintTooltip> : node;

  const go = (id: PageId) => {
    setPage(id);
    navigate(`/${id}`);
  };

  const renderItem = (item: NavItem) =>
    tip(
      t(navLabelKey[item.id], uiLanguage),
      <button
        key={item.id}
        className={`sidebar-item ${page === item.id ? "active" : ""}`}
        onClick={() => go(item.id)}
        aria-label={item.label}
        aria-current={page === item.id ? "page" : undefined}
      >
        {page === item.id && (
          <motion.span
            layoutId="sidebar-active-pill"
            className="sidebar-active-pill"
            aria-hidden
            transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34, mass: 0.9 }}
          />
        )}
        <span className="sidebar-item-icon">
          <item.icon size={18} strokeWidth={1.9} />
        </span>
        <span className="sidebar-item-label">{t(navLabelKey[item.id], uiLanguage)}</span>
        {item.countKey !== undefined && counts[item.countKey] > 0 && (
          <span className="sidebar-item-count">{counts[item.countKey]}</span>
        )}
      </button>,
    );

  const renderSection = (title: string, items: NavItem[]) => (
    <div className="sidebar-section">
      <span className="sidebar-section-title">{title}</span>
      <div className="sidebar-section-items">{items.map(renderItem)}</div>
    </div>
  );

  return (
    <div className={`app ${collapsed ? "app-collapsed" : ""}`}>
      <WindowChrome />
      <aside className="sidebar" aria-label="Primary navigation" data-tour="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark">
            <img src="/brand/islamiclib-mark.svg" alt="" draggable={false} />
          </div>
          <div className="sidebar-brand-text">
            <b>IslamicLib</b>
            <small>Nasheed Player</small>
          </div>
          <HintTooltip label={collapsed ? "Expand sidebar" : "Collapse sidebar"} side="right">
            <button
              className="sidebar-toggle"
              onClick={toggleSidebar}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
            >
              <ChevronsLeft size={16} />
            </button>
          </HintTooltip>
        </div>

        {tip(
          "Search recordings (Ctrl K)",
          <button className="sidebar-search" onClick={onSearch} aria-label="Search recordings" data-tour="search">
            <Search size={16} />
            <span>Search recordings…</span>
            <kbd>K</kbd>
          </button>,
        )}

        <nav className="sidebar-nav">
          {renderSection("Browse", browse)}
          {renderSection("Worship", worshipNav)}
          {renderSection("Collections", collections)}
          {renderSection("Saved", saved)}
          {renderSection("Device", device)}
        </nav>

        <div className="sidebar-insights">
          {tip(
            t("nav.stats", uiLanguage),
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
            </button>,
          )}
        </div>

        {tip(
          signedInEmail ? `Account — ${accountName || signedInEmail}` : "Sign in to IslamicLib",
          <button
            className={`sidebar-item sidebar-item-foot ${page === "account" ? "active" : ""}`}
            onClick={() => go("account")}
            aria-label={signedInEmail ? "Your account" : "Sign in to IslamicLib"}
            aria-current={page === "account" ? "page" : undefined}
          >
            <span className="sidebar-item-icon">
              {signedInEmail ? (
                <Avatar url={accountAvatar} name={accountName} email={signedInEmail} size={22} className="sidebar-avatar" />
              ) : (
                <User size={18} strokeWidth={1.9} />
              )}
            </span>
            <span className="sidebar-item-label">{signedInEmail ? (accountName.trim() || "Account") : "Sign in"}</span>
            {unreadNotifications > 0 && (
              <span className="sidebar-item-count" aria-label={`${unreadNotifications} unread notifications`}>{unreadNotifications}</span>
            )}
          </button>,
        )}

        {tip(
          t("nav.settings", uiLanguage),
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
          </button>,
        )}
      </aside>

      <main className="canvas" data-tour="canvas">
        <div className="canvas-scroll">
          <div className="canvas-inner">
            {children}
          </div>
        </div>
      </main>
      <BottomPlayer />
    </div>
  );
}
