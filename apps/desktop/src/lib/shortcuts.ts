/** Display the platform's usual modifier; both Control and Meta are handled. */
export function searchShortcut(platform = typeof navigator === "undefined" ? "" : navigator.platform): string {
  return /Mac|iPhone|iPad|iPod/i.test(platform) ? "⌘ K" : "Ctrl K";
}
