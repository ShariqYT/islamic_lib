import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  AudioLines,
  Disc3,
  Folder,
  Heart,
  Home,
  Library,
  ListMusic,
  Menu,
  Mic2,
  Search,
  Settings,
  Sparkles,
  Clock3,
  Command,
  ChevronDown,
  Plus,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { PlayerBar } from "./PlayerBar";
import type { PageId } from "../types";
import { isNativeDesktop } from "../services/adapters";

const nav: { id: PageId; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Listening room", icon: Home },
  { id: "library", label: "All nasheeds", icon: Library },
  { id: "albums", label: "Albums", icon: Disc3 },
  { id: "reciters", label: "Reciters", icon: Mic2 },
  { id: "playlists", label: "Playlists", icon: ListMusic },
  { id: "favorites", label: "Favorites", icon: Heart },
  { id: "recent", label: "Recently played", icon: Clock3 },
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
  const toggleSidebar = usePlayer((s) => s.toggleSidebar);
  const favCount = usePlayer((s) => s.favorites.length);
  const trackCount = usePlayer((s) => s.tracks.length);
  const playlists = usePlayer((s) => s.playlists);
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSearch]);
  const go = (id: PageId) => {
    setPage(id);
    navigate(`/${id}`);
  };
  return (
    <div
      className={`app-shell flex h-full ${collapsed ? "sidebar-collapsed" : ""}`}
    >
      <aside className="sidebar">
        <div className="brand-row">
          <div className="brand-emblem">
            <AudioLines size={18} />
          </div>
          {!collapsed && (
            <div className="brand-word">
              <b>IslamicLib Player</b>
              <small>THE LISTENING ROOM</small>
            </div>
          )}
          <button
            className="icon-button collapse-toggle"
            onClick={toggleSidebar}
            aria-label="Collapse or expand sidebar"
          >
            <Menu size={17} />
          </button>
        </div>
        <div className="library-chip">
          <span className="status-dot" />
          {!collapsed && (
            <>
              <span>{isNativeDesktop ? "Local library" : "Demo library"}</span>
              <span className="chip-count">{trackCount}</span>
            </>
          )}
        </div>
        <div className="nav-label">YOUR SPACE</div>
        <nav className="side-nav">
          {nav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${page === id ? "active" : ""}`}
              onClick={() => go(id)}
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
          <button
            className={`nav-item ${page === "settings" ? "active" : ""}`}
            onClick={() => go("settings")}
            title={collapsed ? "Settings" : undefined}
          >
            <Settings size={17} strokeWidth={1.7} />
            {!collapsed && <span>Settings</span>}
          </button>
          {!collapsed && (
            <div className="device-card">
              <div className="device-icon">
                <Disc3 size={16} />
              </div>
              <div>
                <b>{isNativeDesktop ? "On-device library" : "Demo library"}</b>
                <small>
                  {isNativeDesktop
                    ? `${trackCount} tracks indexed`
                    : "Frontend preview · no audio"}
                </small>
              </div>
              <ChevronDown size={14} />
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
          <div className="top-right">
            <span className="offline-badge">
              <i /> OFFLINE
            </span>
            <div className="profile-dot">N</div>
          </div>
        </header>
        <section className="page-scroll">{children}</section>
        <PlayerBar />
      </main>
    </div>
  );
}
