import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Volume2, VolumeX } from "lucide-react";
import { useHearingProtection } from "../lib/hearingProtection";
import { usePlayer } from "../stores/player";

const HearingRiskContext = createContext(false);
export const useHearingRisk = () => useContext(HearingRiskContext);

/** The same risk indicator is used by all player-volume sliders. */
export function HearingVolumeIcon({ volume, size = 16 }: { volume: number; size?: number }) {
  const risk = useContext(HearingRiskContext);
  if (risk) return <AlertTriangle size={size} className="ear-warn-icon" data-hearing-icon aria-hidden="true" />;
  if (volume === 0) return <VolumeX size={size} data-hearing-icon aria-hidden="true" />;
  return <Volume2 size={size} data-hearing-icon aria-hidden="true" />;
}

function visibleAnchor(element: HTMLElement | null): element is HTMLElement {
  if (!element?.isConnected) return false;
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > window.innerHeight) return false;
  const x = Math.min(window.innerWidth - 1, Math.max(0, rect.left + rect.width / 2));
  const y = Math.min(window.innerHeight - 1, Math.max(0, rect.top + rect.height / 2));
  const hit = document.elementFromPoint(x, y);
  return !!hit && (element.contains(hit) || hit.contains(element));
}

/** One warning state for all surfaces, anchored to the slider being used. */
export function HearingProtectionProvider({ children }: { children: ReactNode }) {
  const { isEarRisk, showWarningBanner, systemVolume, dismissWarning, lowerToSafeVolume } = useHearingProtection();
  const volume = usePlayer((state) => state.volume);
  const expanded = usePlayer((state) => state.expanded);
  const miniPlayer = usePlayer((state) => state.miniPlayer);
  const page = usePlayer((state) => state.page);
  const powerSaver = usePlayer((state) => state.powerMode === "power-saver");
  const reducedMotion = useReducedMotion();
  const lastAnchor = useRef<HTMLElement | null>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const remember = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-hearing-volume]") : null;
      if (!target) return;
      lastAnchor.current = target;
      setAnchor(target);
    };
    for (const name of ["pointerdown", "focusin", "input", "wheel"]) document.addEventListener(name, remember, true);
    return () => { for (const name of ["pointerdown", "focusin", "input", "wheel"]) document.removeEventListener(name, remember, true); };
  }, []);
  useEffect(() => {
    if (!showWarningBanner) return;
    const selectAnchor = () => {
    const active = document.activeElement instanceof Element ? document.activeElement.closest<HTMLElement>("[data-hearing-volume]") : null;
    const candidates = Array.from(document.querySelectorAll<HTMLElement>("[data-hearing-volume]"));
    const selected = [active, lastAnchor.current, ...candidates.reverse()].find(visibleAnchor) ?? null;
    setAnchor(selected);
    };
    selectAnchor();
    const observer = new MutationObserver(selectAnchor);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [showWarningBanner, expanded, miniPlayer, page]);
  const focusSlider = () => anchor?.querySelector<HTMLElement>('input[type="range"], [role="slider"]')?.focus();
  return (
    <HearingRiskContext.Provider value={isEarRisk}>
      {children}
      {createPortal(<AnimatePresence>
        {showWarningBanner && anchor && <HearingAlert key={anchor.dataset.hearingVolume ?? "volume"}
          anchor={anchor} volume={volume} systemVolume={systemVolume} quietMotion={!!reducedMotion || powerSaver}
          onDismiss={() => { focusSlider(); dismissWarning(); }}
          onLower={() => { focusSlider(); lowerToSafeVolume(); }} />}
      </AnimatePresence>, document.body)}
    </HearingRiskContext.Provider>
  );
}

function HearingAlert({ anchor, volume, systemVolume, quietMotion, onDismiss, onLower }: {
  anchor: HTMLElement; volume: number; systemVolume: number | null; quietMotion: boolean; onDismiss: () => void; onLower: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const measure = () => {
      if (!anchor.isConnected) return;
      const box = anchor.getBoundingClientRect();
      const icon = anchor.querySelector<HTMLElement | SVGElement>("[data-hearing-icon]")?.getBoundingClientRect();
      const width = panel.offsetWidth, height = panel.offsetHeight;
      const left = Math.max(12, Math.min(box.right - width, window.innerWidth - width - 12));
      const above = box.top - 26 - height;
      const top = Math.max(12, Math.min(above >= 12 ? above : box.bottom + 14, window.innerHeight - height - 12));
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
      const x = (icon ? icon.left + icon.width / 2 : box.left + 16) - left;
      const y = (icon ? icon.top + icon.height / 2 : box.top + box.height / 2) - top;
      const surface = panel.firstElementChild as HTMLElement | null;
      if (surface) surface.style.transformOrigin = `${x}px ${y}px`;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel); observer.observe(anchor);
    window.addEventListener("resize", measure);
    document.addEventListener("scroll", measure, true);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); document.removeEventListener("scroll", measure, true); };
  }, [anchor]);
  return (
    <motion.div ref={panelRef} className="ear-warning-popover ear-warning-portal" role="group" aria-label="Hearing protection">
      <motion.div className="ear-warning-surface"
        initial={quietMotion ? false : { scaleX: .08, scaleY: .08, opacity: 1 }}
        animate={{ scaleX: 1, scaleY: 1, opacity: 1 }}
        exit={quietMotion ? { opacity: 0, transition: { duration: 0 } } : {
          scaleX: .08, scaleY: .08, opacity: 0,
          transition: { default: { type: "spring", stiffness: 260, damping: 22, delay: .07 }, opacity: { duration: .1, delay: .38 } },
        }}
        transition={quietMotion ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 22 }}>
        <motion.div initial={quietMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : .07 } }}
          transition={{ duration: quietMotion ? 0 : .16, delay: quietMotion ? 0 : .16 }}>
          <div className="ear-warning-head"><span className="ear-warning-symbol"><AlertTriangle size={17} /></span><span><small>HEARING PROTECTION</small><b>High listening volume</b></span></div>
          <p role="alert">{systemVolume === null ? "Your player volume is high." : "Your player and system output levels are high."} Listening loudly for extended periods can affect your hearing.</p>
          <div className="ear-warning-levels"><span>PLAYER <b>{Math.round(volume)}%</b></span>{systemVolume !== null && <span>SYSTEM <b>{systemVolume}%</b></span>}</div>
          <div className="ear-warning-actions">
            <button type="button" className="ear-warning-secondary" onClick={onDismiss}>Dismiss</button>
            <button type="button" className="ear-warning-primary" onClick={onLower}>Set player to 50%</button>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
