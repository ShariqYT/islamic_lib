import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ChevronLeft, ChevronRight, Compass, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePlayer } from "../stores/player";

/**
 * Guided tour — a first-run spotlight walkthrough of the desktop shell.
 *
 * Steps anchor to stable `data-tour` landmarks that always exist (sidebar,
 * search, canvas, mini-player transport, EQ, queue, Zen mode, the top-bar
 * shortcuts button). A padded highlight ring doubles as the backdrop (its
 * box-shadow dims everything else); clicks land on a blocker layer so the
 * app underneath can't be triggered mid-tour. Arrow keys move between
 * steps, Esc skips, and completion/skip is remembered in localStorage so
 * the tour only auto-offers once. It can be replayed any time from the
 * compass button in the top bar or Ctrl/Command K, then “Take the guided tour”.
 */

const TOUR_SEEN_KEY = "nasheed.tourSeen.v1";
const OPEN_EVENT = "nasheed-open-tour";

type Placement = "top" | "bottom" | "left" | "right";

interface TourStep {
  id: string;
  selector: string;
  title: string;
  body: string;
  placement: Placement;
  page?: "library" | "settings" | "queue";
  surface?: "tools" | "shortcuts" | "search";
}

const STEPS: TourStep[] = [
  {
    id: "sidebar",
    selector: '[data-tour="sidebar"]',
    title: "Everything in its place",
    body: "Browse, worship, collections, saved and device sections — the counts update live as your library changes. Collapse the rail with the chevron for a wider canvas.",
    placement: "right",
  },
  {
    id: "search",
    selector: '.palette-input',
    surface: "search",
    title: "Search (almost) anything",
    body: "Ctrl/Command K opens one palette for recordings, pages, themes and actions. Type a name, pick a result, done — no hunting through menus.",
    placement: "bottom",
  },
  {
    id: "canvas",
    selector: '[data-tour="canvas"]',
    title: "Your workspace",
    body: "This area shows the page you choose in the sidebar. In All recordings, use selection checkboxes or right-click supported recordings for available actions.",
    placement: "bottom",
  },
  {
    id: "tag-editor",
    selector: '.library-toolbar',
    page: "library",
    title: "Make a recording your own",
    body: "In All recordings, right-click a supported local audio file and choose Edit tags and artwork. Adjust its details or cover, then save a copy or review replacing the original with a backup.",
    placement: "right",
  },
  {
    id: "desktop-sync",
    selector: '.account-settings-panel',
    page: "settings",
    title: "Sync your desktop backup",
    body: "Sign in, then open Settings → Account & language → Sync desktop backup. Review conflicts before syncing. Audio files stay here; website playlists, favorites and history are separate from this backup.",
    placement: "right",
  },
  {
    id: "visualizer",
    selector: '.sound-options-panel .setting-row',
    page: "settings",
    title: "Choose your visualizer",
    body: "In Settings → Sound & playback, choose a visualizer style or None to turn it off. The full player also offers a style selector; the Zen and compact controls cycle the same styles.",
    placement: "right",
  },
  {
    id: "effects",
    selector: '.sound-equalizer .audio-effects-presets',
    page: "settings",
    title: "Playback effects",
    body: "Combine reverb, muffling and bass boost, or choose a preset. Slowed + reverb sets a slower playback speed; Off bypasses the effects without changing your files.",
    placement: "top",
  },
  {
    id: "transport",
    selector: '[data-tour="transport"]',
    title: "Transport & time",
    body: "Space plays and pauses, Left and Right Arrow seek by five seconds, Shift + Left or Right Arrow skips tracks, Up and Down Arrow adjust volume. Shuffle and repeat live either side of the play button.",
    placement: "top",
  },
  {
    id: "eq",
    selector: '.sound-equalizer .eq-preset-strip',
    page: "settings",
    title: "Shape the sound",
    body: "A five-band equalizer with one-tap presets — Nasheed, Duff, Vocal, Warm and more — in Player tools on the mini player, or press E from anywhere.",
    placement: "top",
  },
  {
    id: "queue",
    selector: '.queue-page .page-heading, .queue-page .queue-empty, .queue-page .queue-list-label',
    page: "queue",
    title: "Up next",
    body: "Open the queue from Player tools, or press Q. In the full player, click any row to jump straight to it, or clear the queue when you're done.",
    placement: "top",
  },
  {
    id: "zen",
    selector: '[data-tour="listening-modes"]',
    surface: "tools",
    title: "Zen mode",
    body: "Open Zen from Player tools or press Z. On desktop Zen enters fullscreen and restores the previous window state on exit. Its visualizer button cycles styles, including None.",
    placement: "top",
  },
  {
    id: "compact",
    selector: '[data-tour="listening-modes"]',
    surface: "tools",
    title: "Compact player",
    body: "Open Compact mini player from Player tools or press P. The app becomes a movable compact window; use its restore button or Esc to return. Pin keeps it above other windows.",
    placement: "top",
  },
  {
    id: "shortcuts",
    selector: '.shortcut-group',
    surface: "shortcuts",
    title: "Every shortcut, one key",
    body: "Press ? for the complete list any time. Want this tour again? The compass button beside it — or Ctrl/Command K, then “Take the guided tour” — replays it instantly.",
    placement: "bottom",
  },
];

const seen = () => {
  try {
    return window.localStorage.getItem(TOUR_SEEN_KEY) === "1";
  } catch {
    return true; // storage unavailable → don't nag on every launch
  }
};
const markSeen = () => {
  try {
    window.localStorage.setItem(TOUR_SEEN_KEY, "1");
  } catch {
    /* best effort */
  }
};
/** Fire-and-forget opener used by the top bar, the command palette and tests. */
export const openTour = () => {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT));
};

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}
const toRect = (r: DOMRect): Rect => ({
  top: r.top,
  left: r.left,
  width: r.width,
  height: r.height,
  right: r.right,
  bottom: r.bottom,
});

export function AppTour() {
  const [open, setOpen] = useState(false);
  const page = usePlayer((state) => state.page);
  const savedNavigation = useRef<Pick<ReturnType<typeof usePlayer.getState>, "page" | "query" | "selection" | "selectionAnchor"> | null>(null);
  const savedCanvasScroll = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  const powerSaver = usePlayer((state) => state.powerMode === "power-saver");
  const quietMotion = reducedMotion || powerSaver;
  const [steps, setSteps] = useState<TourStep[]>(STEPS);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardSize, setCardSize] = useState({ w: 340, h: 190 });
  const cardRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<Element | null>(null);
  const savedSidebarScroll = useRef<{ node: HTMLElement; top: number } | null>(null);
  const rafRef = useRef(0);

  const start = useCallback(() => {
    const available = STEPS.filter((step) => step.page || step.surface || document.querySelector(step.selector));
    if (!available.length) return;
    const { page, query, selection, selectionAnchor } = usePlayer.getState();
    savedNavigation.current = { page, query, selection, selectionAnchor };
    savedCanvasScroll.current = document.querySelector<HTMLElement>(".canvas-scroll")?.scrollTop ?? null;
    previousFocus.current = document.activeElement;
    const sidebarScroll = document.querySelector<HTMLElement>(".sidebar-nav");
    savedSidebarScroll.current = sidebarScroll ? { node: sidebarScroll, top: sidebarScroll.scrollTop } : null;
    setSteps(available);
    setStepIndex(0);
    setRect(null);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    markSeen();
    window.dispatchEvent(new CustomEvent("nasheed-tour-surface", { detail: "" }));
    setOpen(false);
    if (savedNavigation.current) usePlayer.setState(savedNavigation.current);
    savedNavigation.current = null;
    const scrollTop = savedCanvasScroll.current;
    savedCanvasScroll.current = null;
    if (scrollTop !== null) requestAnimationFrame(() => requestAnimationFrame(() => {
      const canvas = document.querySelector<HTMLElement>(".canvas-scroll");
      if (canvas) canvas.scrollTop = scrollTop;
    }));
    if (savedSidebarScroll.current?.node.isConnected) savedSidebarScroll.current.node.scrollTop = savedSidebarScroll.current.top;
    savedSidebarScroll.current = null;
    const restore = previousFocus.current;
    previousFocus.current = null;
    if (restore instanceof HTMLElement && restore.isConnected) restore.focus();
  }, []);

  // First-run offer — let the workspace settle before starting the walkthrough.
  useEffect(() => {
    if (seen()) return;
    const timer = window.setTimeout(start, 2400);
    return () => window.clearTimeout(timer);
  }, [start]);

  // On-demand reopening (top-bar compass, command palette).
  useEffect(() => {
    const onOpen = () => start();
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [start]);

  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent("nasheed-tour-surface", { detail: steps[stepIndex]?.surface ?? "" }));
  }, [open, steps, stepIndex]);

  // Measure the anchored element; re-measure on resize and any scroll
  // (the canvas scrolls inside an inner container, caught via capture).
  const scheduleMeasure = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const step = steps[stepIndex];
      const el = step ? document.querySelector(step.selector) : null;
      setRect(el ? toRect(el.getBoundingClientRect()) : null);
    });
  }, [steps, stepIndex]);

  useLayoutEffect(() => {
    if (!open) return;
    const step = steps[stepIndex];
    if (step?.page && step.page !== page) {
      usePlayer.getState().setPage(step.page);
      return;
    }
    const target = document.querySelector<HTMLElement>(step?.selector ?? "");
    // Items can be clipped by the sidebar scroller. Bring small landmarks into
    // view before measuring, without scrolling large workspace landmarks.
    if (target && typeof target.scrollIntoView === "function" && !["sidebar", "canvas"].includes(steps[stepIndex]?.id ?? "")) {
      target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
    scheduleMeasure();
    // Follow layout / sidebar transitions briefly, then stop doing per-frame work.
    let measureFrames = 0;
    let followFrame = 0;
    const follow = () => {
      // Previewed dialogs and menus may autofocus as they mount. The tour
      // remains the active modal until it is dismissed.
      if (cardRef.current && !cardRef.current.contains(document.activeElement)) cardRef.current.focus({ preventScroll: true });
      const currentTarget = document.querySelector<HTMLElement>(steps[stepIndex]?.selector ?? "");
      if (steps[stepIndex]?.page && currentTarget) {
        const bounds = currentTarget.getBoundingClientRect();
        if (bounds.top < 55 || bounds.top > window.innerHeight - 100) {
          currentTarget.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        }
      }
      scheduleMeasure();
      if (++measureFrames < 30) followFrame = requestAnimationFrame(follow);
    };
    followFrame = requestAnimationFrame(follow);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleMeasure);
    if (target) observer?.observe(target);
    const onResize = () => scheduleMeasure();
    const onScroll = () => scheduleMeasure();
    window.addEventListener("resize", onResize);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      cancelAnimationFrame(rafRef.current);
      cancelAnimationFrame(followFrame);
      observer?.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [open, page, scheduleMeasure, steps, stepIndex]);

  // Card size is needed for edge clamping and flip decisions.
  useLayoutEffect(() => {
    if (!open) return;
    const node = cardRef.current;
    if (node) setCardSize({ w: node.offsetWidth, h: node.offsetHeight });
  }, [open, stepIndex]);

  // Keyboard: arrows navigate, Esc skips, Tab traps inside the card, and
  // everything else is swallowed so app shortcuts (Space, seeks, …) don't fire.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        setStepIndex((i) => Math.min(i + 1, steps.length - 1));
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        setStepIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (event.key === "Tab") {
        const node = cardRef.current;
        if (!node) return;
        const focusables = Array.from(node.querySelectorAll<HTMLElement>("button")).filter(
          (el) => !el.hasAttribute("disabled"),
        );
        if (!focusables.length) return;
        event.preventDefault();
        event.stopPropagation();
        const index = focusables.indexOf(document.activeElement as HTMLElement);
        const delta = event.shiftKey ? -1 : 1;
        const next = focusables[(index + delta + focusables.length) % focusables.length];
        next?.focus();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, steps.length, close]);

  // Move focus to the card whenever the step changes.
  useLayoutEffect(() => {
    if (open) cardRef.current?.focus({ preventScroll: true });
  }, [open, stepIndex]);

  const step = steps[stepIndex];
  if (!step) return null;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  // --- Card placement -------------------------------------------------
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 14;
  const cardW = Math.min(cardSize.w, vw - 2 * pad);
  const cardH = cardSize.h;
  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), Math.max(min, max));

  let placement: Placement = step.placement;
  if (rect) {
    if (placement === "top" && rect.top - cardH - 16 < pad) placement = "bottom";
    else if (placement === "bottom" && rect.bottom + cardH + 16 > vh - pad) placement = "top";
    else if (placement === "right" && rect.right + cardW + 16 > vw - pad)
      placement = rect.left - cardW - 16 >= pad ? "left" : "bottom";
    else if (placement === "left" && rect.left - cardW - 16 < pad)
      placement = rect.right + cardW + 16 <= vw - pad ? "right" : "bottom";
  }

  let cardTop = pad;
  let cardLeft = pad;
  if (rect) {
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    if (placement === "right") {
      cardLeft = rect.right + 16;
      cardTop = centerY - cardH / 2;
    } else if (placement === "left") {
      cardLeft = rect.left - cardW - 16;
      cardTop = centerY - cardH / 2;
    } else if (placement === "top") {
      cardLeft = centerX - cardW / 2;
      cardTop = rect.top - cardH - 16;
    } else {
      cardLeft = centerX - cardW / 2;
      cardTop = rect.bottom + 16;
    }
    // Final guard — flips can still overflow on very short viewports.
    cardLeft = clamp(cardLeft, pad, vw - cardW - pad);
    cardTop = clamp(cardTop, pad, vh - cardH - pad);
  } else {
    cardLeft = clamp((vw - cardW) / 2, pad, vw - cardW - pad);
    cardTop = clamp((vh - cardH) / 2, pad, vh - cardH - pad);
  }

  const spotlightPad = 7;
  const caretOffset = rect
    ? clamp(rect.left + rect.width / 2 - cardLeft, 22, cardW - 22)
    : cardW / 2;

  const launcher = document.querySelector<HTMLElement>(".window-tour")?.getBoundingClientRect();
  const tourOrigin = launcher && launcher.width && launcher.height ? {
    x: launcher.left + launcher.width / 2 - (cardLeft + cardW / 2),
    y: launcher.top + launcher.height / 2 - (cardTop + cardH / 2),
    scaleX: launcher.width / cardW,
    scaleY: launcher.height / cardH,
  } : { x: 0, y: -12, scaleX: 0.96, scaleY: 0.96 };

  return (
    <AnimatePresence>
    {open && <motion.div className="tour-root" aria-hidden={false}
      initial="hidden" animate="visible" exit="hidden"
      variants={{ visible: {}, hidden: { transition: { when: "afterChildren" } } }}>
      {/* Clicks are swallowed so the app underneath can't be triggered. */}
      <div className="tour-blocker" onMouseDown={(e) => e.stopPropagation()} />
      {rect && (
        <motion.div
          className="tour-spotlight"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: quietMotion ? 0 : 0.3 }}
          style={{
            top: rect.top - spotlightPad,
            left: rect.left - spotlightPad,
            width: rect.width + spotlightPad * 2,
            height: rect.height + spotlightPad * 2,
          }}
          aria-hidden="true"
        />
      )}
      <motion.div
        ref={cardRef}
        className="tour-card"
        role="dialog"
        aria-modal="true"
        aria-label={`Guided tour, step ${stepIndex + 1} of ${steps.length}: ${step.title}`}
        tabIndex={-1}
        style={{ top: cardTop, left: cardLeft }}
        initial={quietMotion ? false : { ...tourOrigin, opacity: 1 }}
        animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1 }}
        exit={quietMotion ? { opacity: 0, transition: { duration: 0 } } : {
          ...tourOrigin, opacity: 0,
          transition: { default: { type: "spring", stiffness: 230, damping: 20, mass: 0.9, delay: 0.08 }, opacity: { duration: 0.12, delay: 0.52 } },
        }}
        transition={quietMotion ? { duration: 0 } : { type: "spring", stiffness: 230, damping: 20, mass: 0.9 }}
      >
        <motion.div initial={quietMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : 0.08 } }}
          transition={{ duration: quietMotion ? 0 : 0.18, delay: quietMotion ? 0 : 0.2 }}>
        <div className={`tour-caret tour-caret-${placement}`} style={caretStyle(caretOffset, placement)} aria-hidden="true" />
        <div className="tour-card-head">
          <span className="tour-card-badge">
            <Compass size={14} strokeWidth={2} />
            Guided tour
          </span>
          <span className="tour-card-count">
            {stepIndex + 1} / {steps.length}
          </span>
          <button className="tour-card-close" onClick={close} aria-label="End the tour">
            <X size={15} strokeWidth={2} />
          </button>
        </div>
        <div className="tour-progress" role="progressbar" aria-label="Tour progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={stepIndex + 1}>
          <span style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
        </div>
        <h2 className="tour-card-title">{step.title}</h2>
        <p className="tour-card-body">{step.body}</p>
        <div className="tour-card-foot">
          <button className="tour-skip" onClick={close}>
            Skip tour
          </button>
          <span className="tour-key-hint">Use ← → to navigate</span>
          <div className="tour-card-nav">
            {!isFirst && (
              <button className="tour-btn-ghost" onClick={() => setStepIndex((i) => Math.max(0, i - 1))}>
                <ChevronLeft size={15} strokeWidth={2} />
                Back
              </button>
            )}
            {isLast ? (
              <button className="tour-btn-primary" onClick={close}>
                Done
              </button>
            ) : (
              <button
                className="tour-btn-primary"
                onClick={() => setStepIndex((i) => Math.min(i + 1, steps.length - 1))}
              >
                Next
                <ChevronRight size={15} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
        </motion.div>
      </motion.div>
    </motion.div>}
    </AnimatePresence>
  );
}

function caretStyle(offset: number, placement: Placement) {
  if (placement === "top" || placement === "bottom") {
    return { left: offset, transform: "translateX(-50%) rotate(45deg)" };
  }
  return { top: "50%", transform: "translateY(-50%) rotate(45deg)" };
}
