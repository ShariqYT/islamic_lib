"use client";

import { useSyncExternalStore } from "react";
import { readMigratedLocalStorageItem, writeMigratedLocalStorageItem } from "@/lib/storage/local-storage-migration";

/** Browser notification permission, or "unsupported" where the Notification API is missing. */
export type AlertPermission = NotificationPermission | "unsupported";

const permissionEvent = "islamiclib-notification-permission";
export const remindersChangedEvent = "islamiclib-reminders-changed";

function readPermission(): AlertPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return window.Notification.permission;
}

function subscribePermission(listener: () => void) {
  window.addEventListener(permissionEvent, listener);
  window.addEventListener("focus", listener);
  return () => {
    window.removeEventListener(permissionEvent, listener);
    window.removeEventListener("focus", listener);
  };
}

export function useAlertPermission() {
  return useSyncExternalStore(subscribePermission, readPermission, () => "default" as AlertPermission);
}

export async function requestAlertPermission(): Promise<AlertPermission> {
  if (!("Notification" in window)) return "unsupported";
  const result = await window.Notification.requestPermission();
  window.dispatchEvent(new Event(permissionEvent));
  return result;
}

/** Shows a system notification (through the service worker when it is active, so clicks focus the app). */
export async function showSystemAlert(title: string, body: string, href: string, tag: string) {
  if (readPermission() !== "granted") return false;
  const options: NotificationOptions = { body, tag, icon: "/icon.svg", badge: "/icon.svg", data: { href } };
  try {
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (registration?.active) {
      await registration.showNotification(title, options);
      return true;
    }
    const notification = new window.Notification(title, options);
    notification.onclick = () => { window.focus(); window.location.assign(href); notification.close(); };
    return true;
  } catch {
    return false;
  }
}

/**
 * Claims one occurrence of a reminder so it rings once even with several tabs open. Returns false
 * when another tab (or an earlier tick) already claimed it.
 */
export function claimOccurrence(key: string, at: number) {
  const storageKey = `islamiclib-reminder-fired:${key}`;
  try {
    if (readMigratedLocalStorageItem(storageKey)) return false;
    writeMigratedLocalStorageItem(storageKey, String(at));
    // Keep storage tidy: forget claims older than two days.
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const name = window.localStorage.key(index);
      if (!name?.startsWith("islamiclib-reminder-fired:")) continue;
      if (Number(window.localStorage.getItem(name)) < at - 2 * 86_400_000) window.localStorage.removeItem(name);
    }
    return true;
  } catch {
    return true;
  }
}

export function announceRemindersChanged() {
  window.dispatchEvent(new Event(remindersChangedEvent));
}
