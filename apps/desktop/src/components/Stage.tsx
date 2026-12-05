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
  Mic2,
  Search,
  Settings,
  Clock3,
} from "lucide-react";
import { usePlayer } from "../stores/player";
import { WindowChrome } from "./WindowChrome";
import type { PageId } from "../types";

const rail: { id: PageId; label: string; icon: typeof Home }[] = [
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

export function Stage({
  children,
  onSearch,
}: {
  children: React.ReactNode;
  onSearch: () => void;
}) {
  const page = usePlayer((s) => s.page);
  const setPage = usePlayer((s) => s.setPage);
  const favCount = usePlayer((s) => s.favorites.length);
  const trackCount = usePlayer((s) => s.tracks.length);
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
  }, [onSearch, toggle, next, previous]);

  const go = (id: PageId) => {
    setPage(id);
    navigate(`/${id}`);
  };

  return (
    <div className="app">
      <WindowChrome />
      <nav className="rail" aria-label="Primary">
        <div className="rail-logo">
          <img src="/brand/islamiclib-mark.svg" alt="" draggable={false} />
        </div>
        <div className="rail-nav">
          {rail.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`rail-item ${page === id ? "active" : ""}`}
              onClick={() => go(id)}
              aria-label={label}
              aria-current={page === id ? "page" : undefined}
              title={label}
            >
              <Icon size={21} strokeWidth={1.7} />
            </button>
          ))}
        </div>
        <div className="rail-foot">
          <button
            className={`rail-item ${page === "settings" ? "active" : ""}`}
            onClick={() => go("settings")}
            aria-label="Settings"
            aria-current={page === "settings" ? "page" : undefined}
            title="Settings"
          >
            <Settings size={21} strokeWidth={1.7} />
          </button>
        </div>
      </nav>
      <main className="canvas">
        <div className="canvas-scroll">
          <div className="canvas-inner">
            <div className="canvas-meta-bar">
              <span className="overline">
                {trackCount} RECORDINGS · {favCount} SAVED
              </span>
              <button className="btn btn-ghost btn-sm" onClick={onSearch}>
                <Search size={14} /> Search
              </button>
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
