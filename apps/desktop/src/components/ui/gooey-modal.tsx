import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { BackdropLease } from "./shared-backdrop";
import { usePlayer } from "../../stores/player";

type Props = {
  open: boolean;
  onClose: () => void;
  sourceSelector?: string;
  sourceRect?: { left: number; top: number; width: number; height: number };
  returnFocus?: () => void;
  sourceLabel?: string;
  title: string;
  label?: string;
  icon?: ReactNode;
  width: number;
  children: ReactNode;
};

/** Modal surface travels to its launcher; content fades before the surface shrinks. */
export function GooeyModal({ open, ...props }: Props) {
  const reducedMotion = useReducedMotion();
  const powerSaver = usePlayer((state) => state.powerMode === "power-saver");
  const quietMotion = reducedMotion || powerSaver;
  const closeRef = useRef(props.onClose);
  closeRef.current = () => {
    if (props.returnFocus) props.returnFocus();
    else if (props.sourceSelector) document.querySelector<HTMLElement>(props.sourceSelector)?.focus();
    props.onClose();
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.stopPropagation(); closeRef.current(); return; }
      if (event.key !== "Tab") return;
      const dialog = document.querySelector<HTMLElement>(".gooey-modal[role=dialog]");
      if (!dialog?.contains(document.activeElement)) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .filter((element) => element.getClientRects().length > 0);
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1]?.focus(); }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0]?.focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey, true); document.body.style.overflow = overflow; };
  }, [open]);

  return createPortal(
    <>
      <BackdropLease active={open} />
      <AnimatePresence>
        {open && <GooeyModalSurface {...props} onClose={() => closeRef.current()} quietMotion={!!quietMotion} />}
      </AnimatePresence>
    </>,
    document.body,
  );
}

function GooeyModalSurface({ onClose, sourceSelector, sourceRect, sourceLabel, title, label, icon, width, children, quietMotion }: Omit<Props, "open"> & { quietMotion: boolean }) {
  const isPresent = useIsPresent();
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const [source] = useState(() => sourceRect ?? (sourceSelector ? document.querySelector<HTMLElement>(sourceSelector)?.getBoundingClientRect() : undefined));
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const measure = () => setPanelHeight(panel.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  const panelWidth = Math.min(width, window.innerWidth - 32);
  const origin = source && source.width && source.height ? {
    x: source.left + source.width / 2 - window.innerWidth / 2,
    y: source.top + source.height / 2 - window.innerHeight / 2,
    scaleX: source.width / panelWidth,
    scaleY: source.height / (panelHeight || 400),
  } : { x: 0, y: 12, scaleX: 0.95, scaleY: 0.95 };
  const close = () => onClose();
  return (
    <motion.div className="app-modal-backdrop gooey-modal-backdrop"
      initial="hidden" animate="visible" exit="hidden"
      variants={{ visible: {}, hidden: { transition: { when: "afterChildren" } } }}
      onPointerDown={close} style={{ pointerEvents: isPresent ? "auto" : "none" }}>
      <motion.div className="gooey-modal-dim" aria-hidden="true"
        variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
        transition={{ duration: quietMotion ? 0 : 0.3 }} />
      {sourceLabel && source && !quietMotion && <motion.div aria-hidden="true" className="gooey-modal-source" style={{ left: source.left, top: source.top, width: source.width, height: source.height }} initial={{ opacity: 1 }} animate={{ opacity: 0, transition: { duration: .16, delay: .12 } }} exit={{ opacity: [0, 1, 0], transition: { duration: .48, times: [0, .68, 1] } }}>{sourceLabel}</motion.div>}
      <motion.div ref={panelRef} className="app-modal gooey-modal" role="dialog" aria-modal="true"
        aria-label={label ?? title} aria-hidden={!isPresent || undefined}
        style={{ width: `min(${width}px, calc(100vw - 32px))` }} onPointerDown={(event) => event.stopPropagation()}
        initial={quietMotion ? false : { ...origin, opacity: 1, borderRadius: 10 }}
        animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, borderRadius: 20 }}
        exit={quietMotion ? { opacity: 0, transition: { duration: 0 } } : {
          ...origin, opacity: 0, borderRadius: 10,
          transition: { default: { type: "spring", stiffness: 230, damping: 20, mass: 0.9, delay: 0.08 }, opacity: { duration: 0.12, delay: 0.52 } },
        }}
        transition={quietMotion ? { duration: 0 } : { type: "spring", stiffness: 230, damping: 20, mass: 0.9 }}>
        <motion.div initial={quietMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : 0.08 } }}
          transition={{ duration: quietMotion ? 0 : 0.18, delay: quietMotion ? 0 : 0.2 }}>
          <div className="app-modal-head">
            {icon && <span className="app-modal-icon" aria-hidden>{icon}</span>}
            <h2>{title}</h2>
            <button className="icon-btn app-modal-close" onClick={close} aria-label="Close dialog" autoFocus><X size={16} /></button>
          </div>
          <div className="app-modal-body">{children}</div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
