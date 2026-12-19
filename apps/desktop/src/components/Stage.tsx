import { AnimatedNumber } from './AnimatedNumber';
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
  ListOrdered,
  Mic2,
  MoonStar,
  Search,
  Settings,
  Clock3,
  User,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { isNativeDesktop } from "../services/adapters";
import { notify } from "../services/api";
import { navLabelKey, t } from "../lib/i18n";
import { searchShortcut } from "../lib/shortcuts";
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
  queue: number;
  folders: number;
  downloads: number;
}

const browse: NavItem[] = [
  { id: "home", label: "Listening room", icon: Home, countKey: "home" },
  { id: "online", label: "Online catalog", icon: Globe },
  { id: "library", label: "All recordings", icon: Library, countKey: "library" },
  { id: "queue", label: "Play queue", icon: ListOrdered, countKey: "queue" },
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
  const queue = usePlayer((s) => s.queue);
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
    const allIds = new Set(list.map((t) => t.id));
    return {
      home: local.length,
      library: local.length,
      albums: new Set(local.map((t) => t.album)).size,
      reciters: new Set(local.map((t) => t.reciter)).size,
      playlists: playlists.length,
      favorites: favorites.filter((id) => localIds.has(id)).length,
      recent: recentIds.filter((id) => localIds.has(id)).length,
      queue: queue.filter((id) => allIds.has(id)).length,
      folders: folders.length,
      downloads: Object.keys(downloads).length,
    };
  }, [storeTracks, favorites, playlists, folders, recentIds, queue, downloads]);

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
      if (e.defaultPrevented) return;
      const key = e.key.toLowerCase();
      // F12 (alias F11) — complete full screen, taskbar included. Works even
      // while typing; it's a window-level mode, not an app action.
      if (e.key === "F12" || e.key === "F11") {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      // Menus and dialogs own their arrow keys and text shortcuts. In particular,
      // navigating the player tools must not seek or change volume underneath.
      if (e.target instanceof Element && e.target.closest('[role="menu"], [role="dialog"]')) return;
      // Block browser-native shortcuts so the desktop app never behaves like a web browser.
      if (e.key === "F5" || e.key === "F7") {
        e.preventDefault();
        return;
      }
      if (
        e.key === "F3" ||
        ((e.ctrlKey || e.metaKey) && key === "f")
      ) {
        e.preventDefault();
        const pageSearch = document.querySelector<HTMLInputElement>(
          ".canvas .search input, .canvas .online-search input",
        );
        if (pageSearch) {
          pageSearch.focus();
          pageSearch.select();
        } else {
          onSearch();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === "k") {
        e.preventDefault();
        onSearch();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (key === "p" || key === "s" || key === "u" || key === "g" || key === "h" || key === "j" || key === "r")
      ) {
        e.preventDefault();
        return;
      }
      if (e.altKey && (key === "arrowleft" || key === "arrowright")) {
        e.preventDefault();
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

      // Ctrl+A outside inputs selects all visible audio recordings instead of highlighting UI text.
      if ((e.ctrlKey || e.metaKey) && key === "a") {
        e.preventDefault();
        const containers = Array.from(
          document.querySelectorAll<HTMLElement>("[data-selectable-track-ids]"),
        );
        const domIds = containers
          .flatMap((el) => (el.dataset.selectableTrackIds ?? "").split(","))
          .map((s) => s.trim())
          .filter(Boolean);
        const fallbackIds =
          state.page === "library" || state.page === "home"
            ? offlineTracks(state.tracks).map((t) => t.id)
            : [];
        const allSelectable = Array.from(new Set(domIds.length ? domIds : fallbackIds));
        if (allSelectable.length > 0) {
          state.selectAllIds(allSelectable);
          notify(`Selected all ${allSelectable.length} recordings`);
        }
        return;
      }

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
          state.setVolume(Math.min(100, Math.round(state.volume) + (e.shiftKey ? 5 : 1)));
          return;
        case "arrowdown":
          e.preventDefault();
          state.setVolume(Math.max(0, Math.round(state.volume) - (e.shiftKey ? 5 : 1)));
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
        case "p":
          e.preventDefault();
          state.toggleMiniPlayer();
          return;
        case "z":
          if (state.zenMode || state.miniPlayer) return; // Restore the compact window before entering Zen.
          e.preventDefault();
          state.toggleZenMode();
          return;
        default:
          return;
      }
    };
    const onContextMenu = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      // Prevent default WebView2 browser context menu ("Reload / Inspect / Save as")
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("contextmenu", onContextMenu);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("contextmenu", onContextMenu);
    };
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
        data-tour={item.id === "library" ? "library-nav" : undefined}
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
          <span className="sidebar-item-count"><AnimatedNumber value={counts[item.countKey]}/></span>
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
    <div className={`app app-launch ${collapsed ? "app-collapsed" : ""}`}>
      <WindowChrome />
      <aside className="sidebar" aria-label="Primary navigation" data-tour="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-text"><span className="sidebar-navigation-label">Navigation</span></div>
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
          `Search recordings (${searchShortcut()})`,
          <button className="sidebar-search" onClick={onSearch} aria-label={`Search recordings, pages, and themes (${searchShortcut()})`} aria-keyshortcuts="Control+K Meta+K" aria-haspopup="dialog" data-tour="search">
            <Search size={16} />
            <span>Search recordings…</span>
            <kbd>{searchShortcut()}</kbd>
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
              <span className="sidebar-item-count" aria-label={`${unreadNotifications} unread notifications`}><AnimatedNumber value={unreadNotifications}/></span>
            )}
          </button>,
        )}

        {tip(
          t("nav.settings", uiLanguage),
          <button
            className={`sidebar-item sidebar-item-foot ${page === "settings" ? "active" : ""}`}
            onClick={() => go("settings")}
            aria-label="Settings"
            data-tour="settings-nav"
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
