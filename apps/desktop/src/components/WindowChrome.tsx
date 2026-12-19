import { useEffect, useRef, useState } from "react";
import { Bug, Compass, Expand, Keyboard, Minus, Minimize2, Shrink, Square, X } from "lucide-react";
import { openTour } from "./AppTour";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isNativeDesktop } from "../services/adapters";
import { flushPersistedPlayerState, usePlayer } from "../stores/player";
import {
  refreshWindowState,
  reapplyAfterResize,
  toggleFullscreen,
} from "../services/windowState";
import { HintTooltip } from "./ui/tooltip";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { ReportDialog } from "./ReportDialog";

export function WindowChrome() {
  const [maximized, setMaximized] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const currentTrack = usePlayer((s) => s.tracks.find((track) => track.id === s.currentId) ?? s.trackSnapshots[s.currentId]);

  useEffect(() => {
    const toggle = () => setShortcutsOpen((v) => !v);
    const openReport = () => setReportOpen(true);
    const onTourSurface = (event: Event) => setShortcutsOpen((event as CustomEvent<string>).detail === "shortcuts");
    window.addEventListener("nasheed-tour-surface", onTourSurface);
    window.addEventListener("nasheed-toggle-shortcuts", toggle);
    window.addEventListener("nasheed-open-report", openReport);
    return () => {
      window.removeEventListener("nasheed-tour-surface", onTourSurface);
      window.removeEventListener("nasheed-toggle-shortcuts", toggle);
      window.removeEventListener("nasheed-open-report", openReport);
    };
  }, []);

  const [fullscreen, setFullscreen] = useState(false);
  const stateRef = useRef({ maximized: false, fullscreen: false });

  useEffect(() => {
    if (!isNativeDesktop) return;
    const current = getCurrentWindow();
    let disposed = false;
    let unlisten: (() => void) | undefined;
    let unlistenClose: (() => void) | undefined;

    const apply = ({ maximized: m, fullscreen: f }: { maximized: boolean; fullscreen: boolean }) => {
      const prev = stateRef.current;
      stateRef.current = { maximized: m, fullscreen: f };
      setMaximized(m);
      setFullscreen(f);
      if (prev.maximized !== m || prev.fullscreen !== f) {
        // Maximize/restore or fullscreen toggle: make sure the OS backdrop
        // gets re-applied once the transition settles.
        void reapplyAfterResize();
      }
    };

    void refreshWindowState().then(apply);
    void current
      .onResized(() => {
        void refreshWindowState().then(apply);
      })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      });
    void current
      .onCloseRequested(() => {
        flushPersistedPlayerState();
      })
      .then((stop) => {
        if (disposed) stop();
        else unlistenClose = stop;
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      unlisten?.();
      unlistenClose?.();
    };
  }, []);

  const invokeWindow = async (
    action: "minimize" | "toggleMaximize" | "close",
  ) => {
    if (!isNativeDesktop) return;
    const current = getCurrentWindow();
    if (action === "minimize") await current.minimize();
    if (action === "toggleMaximize") {
      await current.toggleMaximize();
      const { maximized: m, fullscreen: f } = await refreshWindowState();
      setMaximized(m);
      setFullscreen(f);
      // Let the resize settle, then re-apply the DWM acrylic backdrop —
      // Windows silently stops painting it on maximize/restore.
      await reapplyAfterResize();
    }
    if (action === "close") {
      flushPersistedPlayerState();
      await current.close();
    }
  };

  return (
    <>
    <header
      className="window-chrome"
      data-tauri-drag-region
    >
      <div className="window-chrome-brand" data-tauri-drag-region>
        <img
          className="window-brand-logo"
          src="/brand/islamiclib-mark.svg"
          alt=""
          draggable={false}
          data-tauri-drag-region
        />
        <span className="window-brand-lockup" data-tauri-drag-region>
          <span className="window-brand-name" data-tauri-drag-region>IslamicLib</span>
          <span className="window-brand-edition" data-tauri-drag-region>DESKTOP PLAYER</span>
        </span>
      </div>
      <div className="window-chrome-context" data-tauri-drag-region>
        {currentTrack && <>
          <span className={`window-context-indicator ${currentId && playing ? "is-playing" : ""}`} aria-hidden="true" data-tauri-drag-region><i data-tauri-drag-region /><i data-tauri-drag-region /><i data-tauri-drag-region /></span>
          <span className="window-context-label" data-tauri-drag-region>{playing ? "PLAYING" : "PAUSED"}</span>
          <span className="window-context-track" data-tauri-drag-region title={currentTrack.title}>{currentTrack.title}</span>
        </>}
      </div>
      <div className="window-chrome-actions">
        <div className="window-utility-controls" role="group" aria-label="Help and tools">
        <HintTooltip label="Report a problem" side="bottom">
          <button
            className="window-action window-report"
            onClick={() => setReportOpen(true)}
            aria-label="Report a problem"
            aria-haspopup="dialog"
          >
            <Bug size={16} strokeWidth={1.8} />
          </button>
        </HintTooltip>
        <HintTooltip label="Guided tour" side="bottom">
          <button
            className="window-action window-tour"
            onClick={openTour}
            aria-label="Guided tour"
          >
            <Compass size={16} strokeWidth={1.8} />
          </button>
        </HintTooltip>
        <HintTooltip label="Keyboard shortcuts (?)" side="bottom">
          <button
            className="window-action window-shortcuts"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Keyboard shortcuts"
            aria-haspopup="dialog"
            data-tour="shortcuts"
          >
            <Keyboard size={16} strokeWidth={1.8} />
          </button>
        </HintTooltip>
        </div>
        <div className="window-system-controls" role="group" aria-label="Window controls">
        <HintTooltip label={isNativeDesktop ? "Minimize" : "Available in the installed app"} side="bottom">
          <button
            className="window-action"
            onClick={() => void invokeWindow("minimize")}
            aria-label="Minimize window"
            disabled={!isNativeDesktop}
          >
            <Minus size={16} strokeWidth={1.8} />
          </button>
        </HintTooltip>
        <HintTooltip
          label={
            !isNativeDesktop
              ? "Available in the installed app"
              : maximized
                ? "Restore"
                : "Maximize"
          }
          side="bottom"
        >
          <button
            className="window-action"
            onClick={() => void invokeWindow("toggleMaximize")}
            aria-label={maximized ? "Restore window" : "Maximize window"}
            disabled={!isNativeDesktop}
          >
            {maximized ? (
              <Minimize2 size={14} strokeWidth={1.8} />
            ) : (
              <Square size={13} strokeWidth={1.8} />
            )}
          </button>
        </HintTooltip>
        <HintTooltip
          label={
            !isNativeDesktop
              ? "Available in the installed app"
              : fullscreen
                ? "Exit full screen (F12)"
                : "Full screen (F12)"
          }
          side="bottom"
        >
          <button
            className="window-action"
            onClick={() => void toggleFullscreen().then(setFullscreen)}
            aria-label={fullscreen ? "Exit full screen" : "Enter full screen"}
            aria-pressed={fullscreen}
            disabled={!isNativeDesktop}
          >
            {fullscreen ? (
              <Shrink size={14} strokeWidth={1.8} />
            ) : (
              <Expand size={14} strokeWidth={1.8} />
            )}
          </button>
        </HintTooltip>
        <HintTooltip label={isNativeDesktop ? "Close" : "Available in the installed app"} side="bottom">
          <button
            className="window-action window-close"
            onClick={() => void invokeWindow("close")}
            aria-label="Close IslamicLib Player"
            disabled={!isNativeDesktop}
          >
            <X size={16} strokeWidth={1.8} />
          </button>
        </HintTooltip>
        </div>
      </div>
    </header>
    {/* Dialogs are siblings of the drag region, never children — the window
        must not start dragging from inside them, even before their portals mount. */}
    <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    </>
  );
}
