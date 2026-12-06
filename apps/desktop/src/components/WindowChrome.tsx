import { useEffect, useState } from "react";
import { Bug, Compass, Keyboard, Minus, Minimize2, Square, X } from "lucide-react";
import { openTour } from "./AppTour";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isNativeDesktop } from "../services/adapters";
import { HintTooltip } from "./ui/tooltip";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { ReportDialog } from "./ReportDialog";

export function WindowChrome() {
  const [maximized, setMaximized] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setShortcutsOpen((v) => !v);
    const openReport = () => setReportOpen(true);
    window.addEventListener("nasheed-toggle-shortcuts", toggle);
    window.addEventListener("nasheed-open-report", openReport);
    return () => {
      window.removeEventListener("nasheed-toggle-shortcuts", toggle);
      window.removeEventListener("nasheed-open-report", openReport);
    };
  }, []);

  useEffect(() => {
    if (!isNativeDesktop) return;
    const current = getCurrentWindow();
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void current.isMaximized().then(setMaximized);
    void current
      .onResized(() => {
        void current.isMaximized().then(setMaximized);
      })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      });
    return () => {
      disposed = true;
      unlisten?.();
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
      setMaximized(await current.isMaximized());
    }
    if (action === "close") await current.close();
  };

  return (
    <header
      className="window-chrome"
      data-tauri-drag-region
      onMouseDown={(event) => {
        if (!isNativeDesktop || event.button !== 0) return;
        if (
          event.target instanceof Element &&
          event.target.closest("button, a, input, select, [role='menu']")
        )
          return;
        void getCurrentWindow().startDragging();
      }}
    >
      <div className="window-chrome-brand" data-tauri-drag-region>
        <img
          className="window-brand-logo"
          src="/brand/islamiclib-mark.svg"
          alt=""
          draggable={false}
          data-tauri-drag-region
        />
        <span className="window-brand-name" data-tauri-drag-region>
          IslamicLib Player
        </span>
      </div>
      <div
        className="window-chrome-actions window-system-controls"
        aria-label="Window controls"
      >
        <HintTooltip label="Report a problem" side="bottom">
          <button
            className="window-action"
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
        <HintTooltip label={isNativeDesktop ? "Minimize" : "Minimize (desktop app only)"} side="bottom">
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
              ? "Maximize (desktop app only)"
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
        <HintTooltip label={isNativeDesktop ? "Close" : "Close (desktop app only)"} side="bottom">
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
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    </header>
  );
}
