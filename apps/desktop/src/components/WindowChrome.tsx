import { useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isNativeDesktop } from "../services/adapters";

export function WindowChrome() {
  const [maximized, setMaximized] = useState(false);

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
        <button
          className="window-action"
          onClick={() => void invokeWindow("minimize")}
          aria-label="Minimize window"
          title={isNativeDesktop ? "Minimize" : "Minimize (desktop app only)"}
          disabled={!isNativeDesktop}
        >
          <Minus size={16} strokeWidth={1.8} />
        </button>
        <button
          className="window-action"
          onClick={() => void invokeWindow("toggleMaximize")}
          aria-label={maximized ? "Restore window" : "Maximize window"}
          title={
            isNativeDesktop
              ? maximized
                ? "Restore"
                : "Maximize"
              : "Maximize (desktop app only)"
          }
          disabled={!isNativeDesktop}
        >
          {maximized ? (
            <Copy size={13} strokeWidth={1.8} />
          ) : (
            <Square size={13} strokeWidth={1.8} />
          )}
        </button>
        <button
          className="window-action window-close"
          onClick={() => void invokeWindow("close")}
          aria-label="Close IslamicLib Player"
          title={isNativeDesktop ? "Close" : "Close (desktop app only)"}
          disabled={!isNativeDesktop}
        >
          <X size={16} strokeWidth={1.8} />
        </button>
      </div>
    </header>
  );
}
