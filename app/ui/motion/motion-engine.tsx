"use client";

import { useEffect } from "react";
import type { gsap as GsapInstance } from "gsap";
import type { ScrollTrigger as ScrollTriggerPlugin } from "gsap/ScrollTrigger";
import type { SplitText as SplitTextPlugin } from "gsap/SplitText";

/**
 * Site-wide scroll choreography (GSAP + ScrollTrigger + SplitText).
 *
 * Pages opt in two ways: well-known layout classes get sensible defaults (headlines rise line by
 * line, cards and list rows fade up in staggered batches), and any element can ask for a specific
 * effect with `data-motion`:
 *   - "split"        headline lines rise out of a mask
 *   - "reveal"       fade and lift into place
 *   - "words-scrub"  words brighten one by one as the paragraph scrolls past
 *   - "zoom"         media eases from slightly inset to full size while scrolling
 *   - "parallax"     drifts against the scroll (`data-speed`, default 0.15)
 *   - "count"        whole numbers count up when they come into view
 *   - "off"          (on a container) no motion inside
 * Everything is skipped for people who prefer reduced motion, the admin area stays still, and on "lite"
 * devices (see lib/perf/tier.ts — low-memory phones, iPhones, Data Saver) GSAP is never even downloaded.
 */

const headlineSelector = [
  ".discovery-intro h1", ".explore-intro h1", ".subpage-heading h1", ".ui-page-title", ".quran-hero h1",
  ".reminders-hero h1", ".collection-hero h1", ".surah-hero-title", ".search-page .subpage-heading h1", ".about-lead h1",
].join(",");

const sectionHeadingSelector = [
  ".discovery-section-heading h2", ".discovery-browse h2", ".discovery-invitation h2", ".track-section-header h2",
  ".worship-section-title h2", ".rakah-other-guides > h2",
  ".search-landing-head h2", ".reminders-section-head h2", ".surah-browser-head h2", ".explore-results-heading h2", ".section-header h2",
].join(",");

const batchSelector = [
  ".discovery-track-grid > article", ".discovery-browse > a", ".track-list > li", ".collection-grid > li", ".creator-grid > a",
  ".surah-grid > li", ".search-browse-links > li", ".search-language-tiles > li", ".search-creator-strip > li",
  ".reminder-list > li", ".notification-feed > li", ".submission-items > article", ".library-overview-grid > *",
  ".daily-passage", ".prayer-card", ".dhikr-card", ".quran-continue", ".quran-bookmarks", ".discovery-companion",
  ".explore-side-note", ".creator-cta", ".discovery-invitation", ".discovery-spotlight", ".surah-pager-link", ".about-grid > article",
  ".legal-sections > article",
  // Animate the reading surfaces, never split Arabic or animate an accordion’s measured height.
  ".dua-grid > .dua-card", ".dua-featured", ".hisn-chapters > .ui-disclosure", ".hisn-entries > article",
  ".prayer-choices > button", ".prayer-block-card", ".worship-faq > .ui-disclosure",
  ".rakah-section-header", ".rakah-movement",
].join(",");

const arabicScript = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const done = "motionReady";

let gsap: typeof GsapInstance;
let ScrollTrigger: typeof ScrollTriggerPlugin;
let SplitText: typeof SplitTextPlugin;
let loading: Promise<void> | null = null;

/** GSAP and its plugins load as a separate chunk, and only on devices that will actually animate. */
function loadEngine() {
  loading ??= Promise.all([import("gsap"), import("gsap/ScrollTrigger"), import("gsap/SplitText")]).then(([core, scroll, split]) => {
    gsap = core.gsap;
    ScrollTrigger = scroll.ScrollTrigger;
    SplitText = split.SplitText;
    gsap.registerPlugin(ScrollTrigger, SplitText);
    gsap.defaults({ ease: "power3.out" });
  });
  return loading;
}

// Start fetching as soon as this module runs (in parallel with hydration) when the page will animate.
if (typeof document !== "undefined" && document.documentElement.dataset.motion === "ok" && document.documentElement.dataset.perf !== "lite") {
  void loadEngine().catch(() => undefined);
}

function eligible(element: Element) {
  if (!(element instanceof HTMLElement) || element.dataset[done] || !element.getClientRects().length) return false;
  if (element.closest("[data-motion='off'], .workspace-admin, .np-sheet, .np-drawer, .np-mini, [role='dialog']")) return false;
  return true;
}

/** True once React has hydrated the node; touching server HTML earlier causes hydration mismatches. */
function hydrated(element: Element) {
  return Object.keys(element).some((key) => key.startsWith("__reactFiber$"));
}

/** Set when a scan skipped elements that React hasn't hydrated yet, so the engine looks again. */
let waitingForHydration = false;

function claim<T extends Element>(elements: Iterable<T>) {
  const claimed: HTMLElement[] = [];
  for (const element of elements) {
    if (!eligible(element)) continue;
    if (!hydrated(element)) { waitingForHydration = true; continue; }
    (element as unknown as HTMLElement).dataset[done] = "true";
    claimed.push(element as unknown as HTMLElement);
  }
  return claimed;
}

function splitHeadline(element: HTMLElement, delay = 0) {
  // Splitting Arabic script would break letter joining, so those headings simply fade in.
  if (arabicScript.test(element.textContent ?? "")) {
    gsap.fromTo(element, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1, delay, clearProps: "transform" });
    return;
  }
  SplitText.create(element, {
    type: "lines,words",
    mask: "lines",
    linesClass: "motion-line",
    autoSplit: true,
    onSplit(self) {
      gsap.set(element, { opacity: 1 });
      return gsap.from(self.lines, {
        yPercent: 115,
        rotate: 1.5,
        duration: 1.15,
        ease: "expo.out",
        stagger: 0.09,
        delay,
        scrollTrigger: { trigger: element, start: "top 92%", once: true },
      });
    },
  });
}

function scrubWords(element: HTMLElement) {
  SplitText.create(element, {
    type: "words",
    autoSplit: true,
    onSplit(self) {
      return gsap.fromTo(self.words, { opacity: 0.14 }, {
        opacity: 1,
        ease: "none",
        stagger: 0.12,
        scrollTrigger: { trigger: element, start: "top 82%", end: "bottom 45%", scrub: 0.6 },
      });
    },
  });
}

function countUp(element: HTMLElement) {
  const text = element.textContent?.trim() ?? "";
  if (!/^\d[\d,]*$/.test(text)) return;
  const target = Number(text.replace(/,/g, ""));
  if (!Number.isFinite(target) || target < 2) return;
  const counter = { value: 0 };
  const format = (value: number) => (text.includes(",") ? Math.round(value).toLocaleString("en") : String(Math.round(value)));
  gsap.to(counter, {
    value: target,
    duration: Math.min(2.2, 0.8 + Math.log10(target) * 0.45),
    ease: "power2.out",
    onStart: () => { element.textContent = format(0); },
    onUpdate: () => { element.textContent = format(counter.value); },
    onComplete: () => { element.textContent = text; },
    scrollTrigger: { trigger: element, start: "top 92%", once: true },
  });
}

/** Sets up every not-yet-animated element under `root`; returns how many were claimed. */
function scan(root: ParentNode) {
  let claimed = 0;
  const take = <T extends Element>(elements: Iterable<T>) => {
    const result = claim(elements);
    claimed += result.length;
    return result;
  };
  // One quiet entrance sequence per worship hero, sharing the Qur’an page engine.
  // Claim individual surfaces so the normal scan never animates them a second time.
  // Text stays visible in server HTML and when GSAP is disabled or fails to load.
  for (const hero of root.querySelectorAll<HTMLElement>(".worship-hero")) {
    const copy = take(hero.querySelectorAll<HTMLElement>(
      ":scope > .worship-eyebrow, :scope > p, :scope > .worship-links, :scope > .rakah-guide-badges, :scope > div:not(.prayer-hero-art) > .worship-eyebrow, :scope > div:not(.prayer-hero-art) > p, :scope > div > .worship-links",
    ));
    const artwork = take(hero.querySelectorAll<HTMLElement>(".prayer-hero-art"));
    if (!copy.length && !artwork.length) continue;
    const entrance = gsap.timeline({ scrollTrigger: { trigger: hero, start: "top 92%", once: true } });
    if (copy.length) entrance.fromTo(copy, { opacity: 0, y: 18 }, {
      opacity: 1, y: 0, duration: 0.85, stagger: 0.12, ease: "power3.out", clearProps: "transform",
    }, 0.12);
    if (artwork.length) entrance.fromTo(artwork, { opacity: 0, y: 24, scale: 0.96 }, {
      opacity: 1, y: 0, scale: 1, duration: 1.25, ease: "expo.out", clearProps: "transform",
    }, 0.18);
  }
  for (const element of take(root.querySelectorAll<HTMLElement>("[data-motion='split']"))) splitHeadline(element);
  const headlines = take(root.querySelectorAll<HTMLElement>(headlineSelector));
  headlines.forEach((element, index) => splitHeadline(element, index === 0 ? 0.08 : 0));

  for (const element of take(root.querySelectorAll<HTMLElement>("[data-motion='words-scrub']"))) scrubWords(element);
  for (const element of take(root.querySelectorAll<HTMLElement>("[data-motion='count'], .quran-hero-stats dd, .collection-hero-stats strong"))) countUp(element);

  for (const element of take(root.querySelectorAll<HTMLElement>("[data-motion='zoom'], .discovery-spotlight-art"))) {
    gsap.fromTo(element, { scale: 0.88, filter: "saturate(0.6)" }, {
      scale: 1, filter: "saturate(1)", ease: "none",
      scrollTrigger: { trigger: element, start: "top 92%", end: "top 35%", scrub: 0.8 },
    });
  }

  for (const element of take(root.querySelectorAll<HTMLElement>("[data-motion='parallax'], .quran-hero-art"))) {
    const speed = Number(element.dataset.speed ?? 0.15);
    gsap.to(element, { yPercent: -speed * 100, ease: "none", scrollTrigger: { trigger: element, start: "top bottom", end: "bottom top", scrub: true } });
  }

  const reveals = take(root.querySelectorAll<HTMLElement>(`[data-motion='reveal'], ${sectionHeadingSelector}, .discovery-description, .discovery-actions, .discovery-promise, .quran-hero-lede, .quran-hero-actions, .reminders-lede, .reminders-jump, .prayer-selection-heading, .worship-sidebar, .worship-note`));
  for (const element of reveals) {
    gsap.fromTo(element, { opacity: 0, y: 26 }, {
      opacity: 1, y: 0, duration: 1, clearProps: "transform",
      scrollTrigger: { trigger: element, start: "top 92%", once: true },
    });
  }

  const batch = take(root.querySelectorAll<HTMLElement>(batchSelector));
  if (batch.length) {
    // Opacity only (no visibility change) keeps not-yet-revealed items reachable by keyboard.
    gsap.set(batch, { opacity: 0, y: 34, scale: 0.985 });
    ScrollTrigger.batch(batch, {
      start: "top 97%",
      once: true,
      onEnter: (entered) => gsap.to(entered, { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: "power3.out", stagger: { each: 0.06, from: "start" }, overwrite: true, clearProps: "transform" }),
    });
  }
  // Cover the remaining meaningful worship UI, including controls and content revealed
  // on demand. An already animated ancestor carries its descendants: avoid stacking
  // transforms on every word/icon, splitting Arabic, or tweening accordion heights.
  const worshipSurfaces: HTMLElement[] = [];
  const candidates = root.querySelectorAll<HTMLElement>(
    ".worship-page :is(h2,h3,h4,p,a,button,label,summary,img,ul,ol,nav,.worship-eyebrow,.ui-badge,[role='group']), .worship-sidebar > *",
  );
  for (const element of candidates) {
    if (element.closest("[data-motion-ready], [data-motion='off']")) continue;
    if (!element.getClientRects().length || element.closest("[hidden], [aria-hidden='true']")) continue;
    // Native closed <details> descendants can have layout boxes in some browsers.
    const closed = element.closest("details:not([open])");
    if (closed && !element.closest("summary")) continue;
    worshipSurfaces.push(...take([element]));
  }
  if (worshipSurfaces.length) {
    gsap.set(worshipSurfaces, { opacity: 0, y: 12 });
    ScrollTrigger.batch(worshipSurfaces, {
      start: "top 98%", once: true, batchMax: 6, interval: 0.08,
      onEnter: (entered) => gsap.to(entered, {
        opacity: 1, y: 0, duration: 0.65, ease: "power3.out",
        stagger: { each: 0.035, amount: 0.18 }, overwrite: true, clearProps: "transform",
      }),
    });
  }
  return claimed;
}

/**
 * Safety net for long pages: when content above changes height after the triggers were measured
 * (lazy rendering, images, streamed sections), a trigger can end up past the end of the page.
 * Once scrolling stops, anything still waiting but already on screen is simply revealed.
 */
function revealStragglers() {
  const viewport = window.innerHeight;
  const waiting = [...document.querySelectorAll<HTMLElement>("#main-content [data-motion-ready]")].filter((element) => {
    const box = element.getBoundingClientRect();
    return box.height > 0 && box.top < viewport && box.bottom > 0 && Number(getComputedStyle(element).opacity) < 0.05;
  });
  if (waiting.length) gsap.to(waiting, { opacity: 1, y: 0, scale: 1, duration: 0.8, stagger: 0.05, overwrite: true, clearProps: "transform" });
}

/** Removes triggers whose elements left the page (client-side navigation) so nothing leaks. */
function prune() {
  for (const trigger of ScrollTrigger.getAll()) {
    const element = trigger.trigger;
    if (element && !element.isConnected) trigger.kill();
  }
}

export function MotionEngine() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    if (media.matches || window.location.pathname.startsWith("/admin")) {
      root.dataset.motion = "reduce";
      return;
    }
    if (root.dataset.perf === "lite") {
      root.dataset.motion = "lite";
      return;
    }
    root.dataset.motion = "ok";
    let stop: (() => void) | null = null;
    let cancelled = false;
    loadEngine()
      .then(() => { if (!cancelled) stop = start(media); })
      .catch(() => { root.dataset.motion = "reduce"; });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return null;
}

/** Wires up scanning, re-measuring and preference changes; returns the teardown. */
function start(media: MediaQueryList) {
  let pending: number | null = null;
  let refreshTimer = 0;
  let retryTimer = 0;
  let retries = 0;
  let refreshDeferred = false;
  // Radix temporarily locks document scrolling while a select/dialog is open.
  // Measuring that temporary layout can restore an old scroll offset and move
  // the anchored popup outside the viewport. Refresh once it unlocks instead.
  const refreshLayout = () => {
    if ((document.body.hasAttribute("data-scroll-locked") || document.body.hasAttribute("data-player-sheet-open"))) { refreshDeferred = true; return; }
    refreshDeferred = false;
    ScrollTrigger.refresh(true);
  };
  const lockObserver = new MutationObserver(() => {
    if (refreshDeferred && !(document.body.hasAttribute("data-scroll-locked") || document.body.hasAttribute("data-player-sheet-open"))) refreshLayout();
  });
  lockObserver.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked", "data-player-sheet-open"] });
  // Work waits for an idle moment: React hydrates in small slices and keeps the main thread busy
  // until it is done, so an idle callback never splits text React is still hydrating.
  const idle = typeof window.requestIdleCallback === "function";
  const cancel = () => {
    if (pending === null) return;
    if (idle) window.cancelIdleCallback(pending); else window.clearTimeout(pending);
    pending = null;
  };
  const run = () => {
    // A scan is already queued and will see everything; re-queuing on every mutation could starve it.
    if (pending !== null) return;
    const work = () => {
      pending = null;
      if (window.location.pathname.startsWith("/admin")) return;
      prune();
      const main = document.getElementById("main-content");
      if (!main) return;
      waitingForHydration = false;
      const claimed = scan(main);
      // Streaming Suspense boundaries hydrate after this component; try again shortly.
      window.clearTimeout(retryTimer);
      if (waitingForHydration && retries < 60) {
        retries += 1;
        retryTimer = window.setTimeout(run, 120);
      } else if (!waitingForHydration) retries = 0;
      if (!claimed) return;
      window.clearTimeout(refreshTimer);
      // Late content (streamed sections, images) shifts positions; recalculate once it settles.
      refreshTimer = window.setTimeout(refreshLayout, 350);
    };
    pending = idle ? window.requestIdleCallback(work, { timeout: 1200 }) : window.setTimeout(work, 180);
  };

  run();

  // Opening native details doesn't necessarily insert nodes. Scan its newly visible
  // surfaces too, and make keyboard-focused content visible immediately.
  const onWorshipToggle = (event: Event) => {
    if (media.matches || !(event.target instanceof HTMLDetailsElement) || !event.target.closest(".worship-page")) return;
    if (event.target.open) {
      const content = Array.from(event.target.children).filter((child) => child instanceof HTMLElement && child.tagName !== "SUMMARY");
      gsap.fromTo(content, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, overwrite: true, clearProps: "transform" });
    }
    run();
  };
  const onWorshipFocus = (event: FocusEvent) => {
    if (media.matches || !(event.target instanceof HTMLElement) || !event.target.matches(":focus-visible") || !event.target.closest(".worship-shell")) return;
    let element: HTMLElement | null = event.target;
    while (element && element.closest(".worship-shell")) {
      if (element.dataset.motionReady) {
        gsap.to(element, { opacity: 1, y: 0, scale: 1, duration: 0, overwrite: true, clearProps: "transform" });
      }
      element = element.parentElement;
    }
  };
  document.addEventListener("toggle", onWorshipToggle, true);
  document.addEventListener("focusin", onWorshipFocus);

  // Page height changes (lazily rendered verses, images, expanding sections) move every trigger below
  // them, so re-measure once the layout settles.
  let lastHeight = document.body.scrollHeight;
  let resizeTimer = 0;
  const resizeObserver = new ResizeObserver(() => {
    const height = document.body.scrollHeight;
    if (Math.abs(height - lastHeight) < 40) return;
    lastHeight = height;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(refreshLayout, 250);
  });
  resizeObserver.observe(document.body);
  ScrollTrigger.addEventListener("scrollEnd", revealStragglers);

  const observer = new MutationObserver((records) => {
    if (records.some((record) => record.addedNodes.length || record.type === "attributes")) run();
  });
  const main = document.getElementById("main-content");
  if (main) observer.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state"] });

  // Turning on "reduce motion" mid-visit settles everything immediately.
  const onPreference = () => {
    if (!media.matches) return;
    document.documentElement.dataset.motion = "reduce";
    observer.disconnect();
    resizeObserver.disconnect();
    lockObserver.disconnect();
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    gsap.globalTimeline.getChildren(true, true, true).forEach((animation) => animation.progress(1));
  };
  media.addEventListener("change", onPreference);

  return () => {
    cancel();
    document.removeEventListener("toggle", onWorshipToggle, true);
    document.removeEventListener("focusin", onWorshipFocus);
    window.clearTimeout(refreshTimer);
    window.clearTimeout(retryTimer);
    window.clearTimeout(resizeTimer);
    resizeObserver.disconnect();
    lockObserver.disconnect();
    ScrollTrigger.removeEventListener("scrollEnd", revealStragglers);
    observer.disconnect();
    media.removeEventListener("change", onPreference);
  };
}
