import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  Disc3,
  Folder,
  Heart,
  Home,
  Library,
  ListMusic,
  PanelLeftClose,
  PanelLeftOpen,
  Mic2,
  Search,
  Settings,
  Sparkles,
  Clock3,
  Command,
  Plus,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { PlayerBar } from "./PlayerBar";
import { HintTooltip } from "./ui/tooltip";
import { WindowChrome } from "./WindowChrome";
import type { PageId } from "../types";

const nav: { id: PageId; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Listening room", icon: Home },
  { id: "library", label: "All nasheeds", icon: Library },
  { id: "albums", label: "Albums", icon: Disc3 },
  { id: "reciters", label: "Reciters", icon: Mic2 },
  { id: "playlists", label: "Playlists", icon: ListMusic },
  { id: "favorites", label: "Favorites", icon: Heart },
  { id: "recent", label: "Recently played", icon: Clock3 },
  { id: "stats", label: "Insights", icon: BarChart3 },
  { id: "folders", label: "Folders", icon: Folder },
];
export function Shell({
  children,
  onSearch,
}: {
  children: React.ReactNode;
  onSearch: () => void;
}) {
  const page = usePlayer((s) => s.page);
  const setPage = usePlayer((s) => s.setPage);
  const collapsed = usePlayer((s) => s.sidebarCollapsed);
  const zenMode = usePlayer((s) => s.zenMode);
  const toggleSidebar = usePlayer((s) => s.toggleSidebar);
  const toggleZenMode = usePlayer((s) => s.toggleZenMode);
  const favCount = usePlayer((s) => s.favorites.length);
  const trackCount = usePlayer((s) => s.tracks.length);
  const playlists = usePlayer((s) => s.playlists);
  const navigate = useNavigate();
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onSearch();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "z"
      ) {
        e.preventDefault();
        toggleZenMode();
        return;
      }
      // Playback shortcuts — ignore while typing in a field.
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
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
  }, [onSearch, toggleSidebar, toggleZenMode, toggle, next, previous]);
  const go = (id: PageId) => {
    setPage(id);
    navigate(`/${id}`);
  };
  return (
    <div className={`desktop-frame ${zenMode ? "zen-mode" : ""}`}>
      <WindowChrome />
      <div
        className={`app-shell flex h-full ${collapsed ? "sidebar-collapsed" : ""} ${zenMode ? "zen-mode" : ""}`}
      >
        <aside id="app-sidebar-navigation" className="sidebar">
          <div className="brand-row">
            <div className="brand-emblem">
              <img src="/brand/islamiclib-mark.svg" alt="" draggable={false} />
            </div>
            {!collapsed && (
              <div className="brand-word">
                <b>IslamicLib Player</b>
                <small>THE LISTENING ROOM</small>
              </div>
            )}
            <HintTooltip
              label={
                collapsed
                  ? "Expand sidebar · Ctrl+B"
                  : "Collapse sidebar · Ctrl+B"
              }
            >
              <button
                className="icon-button collapse-toggle"
                onClick={toggleSidebar}
                aria-controls="app-sidebar-navigation"
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? (
                  <PanelLeftOpen size={17} />
                ) : (
                  <PanelLeftClose size={17} />
                )}
              </button>
            </HintTooltip>
          </div>
          <div className="library-chip">
            <span className="status-dot" />
            {!collapsed && (
              <>
                <span>Music library</span>
                <span className="chip-count">{trackCount}</span>
              </>
            )}
          </div>
          <div className="nav-label">YOUR SPACE</div>
          <nav className="side-nav">
            {nav.map(({ id, label, icon: Icon }) => (
              <HintTooltip key={id} label={label}>
                <button
                  className={`nav-item ${page === id ? "active" : ""}`}
                  onClick={() => go(id)}
                  aria-current={page === id ? "page" : undefined}
                  title={collapsed ? label : undefined}
                >
                  <Icon size={17} strokeWidth={1.7} />
                  {!collapsed && (
                    <>
                      <span>{label}</span>
                      {id === "favorites" && <small>{favCount}</small>}
                    </>
                  )}
                </button>
              </HintTooltip>
            ))}
          </nav>
          {!collapsed && (
            <div className="sidebar-playlists">
              <div className="nav-label">
                COLLECTIONS{" "}
                <button
                  onClick={() => go("playlists")}
                  aria-label="Create or browse playlists"
                >
                  <Plus size={15} />
                </button>
              </div>
              {playlists.slice(0, 3).map((playlist, index) => (
                <button
                  className="playlist-link"
                  key={playlist.id}
                  onClick={() => go("playlists")}
                >
                  <span
                    className={`playlist-swatch ${index % 2 ? "swatch-sand" : "swatch-violet"}`}
                  >
                    <Sparkles size={14} />
                  </span>
                  <span>{playlist.name}</span>
                </button>
              ))}
              {playlists.length === 0 && (
                <small className="sidebar-empty">No playlists yet</small>
              )}
            </div>
          )}
          <div className="sidebar-bottom">
            <HintTooltip label="Settings">
              <button
                className={`nav-item ${page === "settings" ? "active" : ""}`}
                onClick={() => go("settings")}
                aria-current={page === "settings" ? "page" : undefined}
                title={collapsed ? "Settings" : undefined}
              >
                <Settings size={17} strokeWidth={1.7} />
                {!collapsed && <span>Settings</span>}
              </button>
            </HintTooltip>
            {!collapsed && (
              <div className="device-card">
                <div className="device-icon">
                  <Disc3 size={16} />
                </div>
                <div>
                  <b>Your collection</b>
                  <small>{trackCount} recordings</small>
                </div>
              </div>
            )}
          </div>
        </aside>
        <main className="main-column">
          <header className="topbar">
            <div className="top-crumb">
              <span>YOUR LIBRARY</span>
              <span className="crumb-slash">/</span>
              <b>{nav.find((n) => n.id === page)?.label ?? "Settings"}</b>
            </div>
            <button className="global-search" onClick={onSearch}>
              <Search size={16} />
              <span>Search your library</span>
              <kbd>
                <Command size={11} /> K
              </kbd>
            </button>
          </header>
          <section className="page-scroll">{children}</section>
          <PlayerBar />
        </main>
      </div>
    </div>
  );
}
