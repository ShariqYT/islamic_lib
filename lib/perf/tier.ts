/**
 * Device performance tiers.
 *
 * "lite" is chosen for phones and laptops that would drop frames or drain their battery on the full visual
 * treatment: 4 GB of RAM or less (Chromium's `deviceMemory`), four CPU cores or fewer, Data Saver, a 2G
 * connection, and every iPhone and iPad (Safari's compositor turns blur and scroll-linked animation into
 * noticeable battery drain). Lite mode skips the GSAP scroll engine entirely, removes backdrop blur and
 * decorative looping animations, and lets the browser skip rendering off-screen content.
 *
 * Listeners can override the automatic choice in Settings; the choice is stored under {@link PERFORMANCE_STORAGE_KEY}.
 */
export const PERFORMANCE_STORAGE_KEY = "islamiclib-performance";
export const performancePreferences = ["auto", "lite", "full"] as const;
export type PerformancePreference = (typeof performancePreferences)[number];
export type PerformanceTier = "lite" | "full";

type NavigatorHints = {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

/** Pure tier decision, shared by the inline head script (as source) and tests. */
export function detectPerformanceTier(hints: NavigatorHints): PerformanceTier {
  const userAgent = hints.userAgent ?? "";
  const ios = /iP(hone|od|ad)/.test(userAgent) || (hints.platform === "MacIntel" && (hints.maxTouchPoints ?? 0) > 1);
  const lowMemory = typeof hints.deviceMemory === "number" && hints.deviceMemory <= 4;
  const fewCores = typeof hints.hardwareConcurrency === "number" && hints.hardwareConcurrency > 0 && hints.hardwareConcurrency <= 4;
  const saveData = hints.connection?.saveData === true;
  const slowNetwork = /(^|-)2g$/.test(hints.connection?.effectiveType ?? "");
  return ios || lowMemory || fewCores || saveData || slowNetwork ? "lite" : "full";
}

export function resolvePerformanceTier(preference: string | null | undefined, hints: NavigatorHints): PerformanceTier {
  if (preference === "lite" || preference === "full") return preference;
  if (preference === "auto") return detectPerformanceTier(hints);
  // New visitors (no stored choice) get full effects by default.
  return "full";
}

/**
 * Runs in <head> before the first paint so no heavy effect ever starts on a lite device.
 * Sets `data-perf` ("lite" | "full") and `data-motion` ("reduce" | "lite" | "ok") on <html>.
 */
export const performanceTierScript = `(()=>{const d=document.documentElement;let p=null;try{p=localStorage.getItem(${JSON.stringify(PERFORMANCE_STORAGE_KEY)})}catch{}const n=navigator;const tier=(${detectPerformanceTier.toString()});const t=p==="lite"||p==="full"?p:p==="auto"?tier({userAgent:n.userAgent,platform:n.platform,maxTouchPoints:n.maxTouchPoints,deviceMemory:n.deviceMemory,hardwareConcurrency:n.hardwareConcurrency,connection:n.connection}):"full";d.dataset.perf=t;d.dataset.motion=matchMedia("(prefers-reduced-motion: reduce)").matches||location.pathname.startsWith("/admin")?"reduce":t==="lite"?"lite":"ok";})();`;

/** Client-only helpers. */
export function isLitePerformance() {
  return typeof document !== "undefined" && document.documentElement.dataset.perf === "lite";
}

export function readPerformancePreference(): PerformancePreference {
  try {
    const value = window.localStorage.getItem(PERFORMANCE_STORAGE_KEY);
    return value === "lite" || value === "full" ? value : "auto";
  } catch {
    return "auto";
  }
}

export function currentNavigatorHints(): NavigatorHints {
  const navigatorWithHints = navigator as Navigator & NavigatorHints;
  return {
    userAgent: navigatorWithHints.userAgent,
    platform: navigatorWithHints.platform,
    maxTouchPoints: navigatorWithHints.maxTouchPoints,
    deviceMemory: navigatorWithHints.deviceMemory,
    hardwareConcurrency: navigatorWithHints.hardwareConcurrency,
    connection: navigatorWithHints.connection,
  };
}

export function writePerformancePreference(preference: PerformancePreference) {
  try {
    if (preference === "auto") window.localStorage.removeItem(PERFORMANCE_STORAGE_KEY);
    else window.localStorage.setItem(PERFORMANCE_STORAGE_KEY, preference);
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for this page only.
  }
  const tier = resolvePerformanceTier(preference, currentNavigatorHints());
  document.documentElement.dataset.perf = tier;
  return tier;
}
