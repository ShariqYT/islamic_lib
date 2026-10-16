"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, MonitorSmartphone, Share, SquarePlus } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// The browser fires beforeinstallprompt once, early; keep it for any install button mounted later.
let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
function notify() { for (const listener of listeners) listener(); }
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
    showToast("NasheedLibrary is installed", "success", { description: "Open it from your home screen or app list." });
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export type InstallState = "installed" | "promptable" | "ios" | "manual";

function readState(): InstallState {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  if (deferredPrompt) return "promptable";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "manual";
}

/** Whether (and how) this browser can install NasheedLibrary as an app. Null until hydrated. */
export function useInstallState() {
  return useSyncExternalStore(subscribe, readState, () => null);
}

export async function promptInstall() {
  if (!deferredPrompt) return false;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  notify();
  await prompt.prompt();
  const choice = await prompt.userChoice.catch(() => ({ outcome: "dismissed" as const }));
  return choice.outcome === "accepted";
}

/** "Install the app" — the native prompt on Android/desktop Chromium, instructions on iPhone/iPad. */
export function InstallAppButton({ className = "ui-btn", label = "Install the app" }: { className?: string; label?: string }) {
  const state = useInstallState();
  const [showIosHelp, setShowIosHelp] = useState(false);
  useEffect(() => {
    if (!showIosHelp) return;
    const timer = window.setTimeout(() => setShowIosHelp(false), 12_000);
    return () => window.clearTimeout(timer);
  }, [showIosHelp]);
  if (!state || state === "installed" || state === "manual") return null;
  if (state === "ios") {
    return (
      <>
        <button className={className} type="button" onClick={() => setShowIosHelp(true)}><SquarePlus size={16} aria-hidden="true" /> Add to Home Screen</button>
        {showIosHelp ? <p className="install-ios-help" role="status"><Share size={14} aria-hidden="true" /> Tap the Share button in Safari, then <strong>Add to Home Screen</strong>.</p> : null}
      </>
    );
  }
  return <button className={className} type="button" onClick={() => void promptInstall()}><Download size={16} aria-hidden="true" /> {label}</button>;
}

export function InstallStatusNote() {
  const state = useInstallState();
  if (state === "installed") return <p className="install-status"><MonitorSmartphone size={15} aria-hidden="true" /> You&apos;re using the installed app.</p>;
  if (state === "manual") return <p className="install-status"><MonitorSmartphone size={15} aria-hidden="true" /> Use your browser&apos;s menu (⋮) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>;
  return null;
}
