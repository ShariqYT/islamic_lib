"use client";

import { useEffect } from "react";

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // A worker from a previous production preview can cache dev CSS chunks.
    // Disabling new registrations alone does not remove that existing worker.
    if (process.env.NODE_ENV !== "production") {
      void (async () => {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations();
          const libraryWorkers = registrations.filter((registration) => {
            const worker = registration.active ?? registration.waiting ?? registration.installing;
            return worker && new URL(worker.scriptURL).pathname === "/sw.js";
          });
          await Promise.all(libraryWorkers.map((registration) => registration.unregister()));
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.filter((key) => key.startsWith("islamiclib-shell-") || key.startsWith("nasheed-library-shell-")).map((key) => caches.delete(key)));
          }
          // An unregistered worker controls the current page until navigation.
          if (libraryWorkers.length && navigator.serviceWorker.controller) window.location.reload();
        } catch { /* Preview must still work when browser storage is unavailable. */ }
      })();
      return;
    }

    void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);
  return null;
}
