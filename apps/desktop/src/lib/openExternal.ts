"use client";

import { isNativeDesktop } from "../services/adapters";

/**
 * Open an external URL (the IslamicLib website) in the user's real browser.
 *
 * Inside the Tauri shell a plain <a target="_blank"> or window.open() is a
 * no-op — the webview has no tab strip. The opener plugin hands the URL to
 * the OS default browser instead. In the dev/browser preview we fall back to
 * window.open so links keep working there.
 */
export function openExternal(url: string | null | undefined): void {
  if (!url) return;
  if (isNativeDesktop) {
    void import("@tauri-apps/plugin-opener")
      .then(({ openUrl }) => openUrl(url))
      .catch(() => {
        /* best-effort: never strand the user in an in-app webview */
      });
    return;
  }
  window.open(url, "_blank", "noopener");
}
