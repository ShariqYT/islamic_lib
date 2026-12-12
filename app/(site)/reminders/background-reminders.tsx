"use client";
import { Switch } from "@/app/ui/toggle";


import { useContext, useEffect, useState } from "react";
import { useI18n } from "@/app/ui/i18n";
import { SessionContext } from "next-auth/react";
import { BellRing, LoaderCircle, Send, Smartphone } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { useHydrated } from "@/app/ui/use-hydrated";

type Status = "checking" | "unsupported" | "ios-install" | "unconfigured" | "denied" | "off" | "on";

function base64UrlToBytes(value: string) {
  const padded = `${value}${"=".repeat((4 - (value.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

function isIosBrowserTab() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

async function currentRegistration() {
  if (!("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.getRegistration().then((registration) => registration ?? navigator.serviceWorker.ready);
}

/**
 * Web Push: reminders arrive as system notifications even when no IslamicLib tab is open.
 * The browser subscription is stored against the account; turning it off removes it again.
 */
export function BackgroundReminders() {
  const hydrated = useHydrated();
  const sessionStatus = useContext(SessionContext)?.status ?? "loading";
  const [status, setStatus] = useState<Status>("checking");
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<"" | "toggle" | "test">("");
  const { t } = useI18n();

  useEffect(() => {
    if (!hydrated || sessionStatus !== "authenticated") return;
    let cancelled = false;
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (!cancelled) setStatus(isIosBrowserTab() ? "ios-install" : "unsupported");
        return;
      }
      const config: { publicKey?: string | null } = await fetch("/api/push/config").then((response) => response.json()).catch(() => ({}));
      if (cancelled) return;
      if (!config.publicKey) { setStatus("unconfigured"); return; }
      setPublicKey(config.publicKey);
      if (Notification.permission === "denied") { setStatus("denied"); return; }
      const registration = await currentRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (!cancelled) setStatus(subscription ? "on" : "off");
    })().catch(() => { if (!cancelled) setStatus("unsupported"); });
    return () => { cancelled = true; };
  }, [hydrated, sessionStatus]);

  async function turnOn() {
    if (!publicKey) return;
    setBusy("toggle");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "off");
        showToast("Notifications weren't allowed", "warning", { description: "Allow notifications for this site to get background reminders." });
        return;
      }
      const registration = await currentRegistration();
      if (!registration) throw new Error("The offline helper isn't ready yet. Reload the page and try again.");
      const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) });
      const json = subscription.toJSON();
      const response = await fetch("/api/push/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      if (!response.ok) {
        const result: { error?: string } = await response.json().catch(() => ({}));
        await subscription.unsubscribe().catch(() => undefined);
        throw new Error(result.error ?? "Background reminders couldn't be turned on.");
      }
      setStatus("on");
      showToast("Background reminders on", "success", { description: "Your reminders will arrive on this device even when the site is closed." });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Background reminders couldn't be turned on.", "error");
    } finally {
      setBusy("");
    }
  }

  async function turnOff() {
    setBusy("toggle");
    try {
      const registration = await currentRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/push/subscriptions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: subscription.endpoint }) }).catch(() => undefined);
        await subscription.unsubscribe();
      }
      setStatus("off");
      showToast("Background reminders off", "info", { description: "Reminders still ring while IslamicLib is open." });
    } catch {
      showToast("Couldn't turn background reminders off", "error");
    } finally {
      setBusy("");
    }
  }

  async function sendTest() {
    setBusy("test");
    try {
      const response = await fetch("/api/push/test", { method: "POST" });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "The test couldn't be sent.");
      showToast("Test sent", "success", { description: "It should appear in a moment." });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "The test couldn't be sent.", "error");
    } finally {
      setBusy("");
    }
  }

  if (!hydrated || sessionStatus !== "authenticated" || status === "checking") return null;

  const copy: Record<Exclude<Status, "checking">, string> = {
    on: "On for this device — reminders arrive even when IslamicLib is closed.",
    off: "Get your reminders as notifications even when IslamicLib is closed.",
    denied: "Notifications are blocked for this site. Allow them in your browser settings, then come back.",
    unconfigured: "Background delivery isn't set up on this site yet. Reminders ring while IslamicLib is open, or add them to your calendar.",
    unsupported: "This browser can't receive background notifications. Reminders still ring while the site is open.",
    "ios-install": "On iPhone and iPad, add IslamicLib to your Home Screen first (choose Share, then Add to Home Screen), then turn this on from the app.",
  };
  const canToggle = status === "on" || status === "off";

  return (
    <div className="background-reminders" data-status={status}>
      <span className="background-reminders-icon" aria-hidden="true">{status === "ios-install" ? <Smartphone size={18} /> : <BellRing size={18} />}</span>
      <div className="background-reminders-copy" id="background-reminders-label">
        <strong>{t.reminders.background}</strong>
        <span>{copy[status]}</span>
      </div>
      <div className="background-reminders-actions">
        {status === "on" ? <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={busy !== ""} onClick={() => void sendTest()}>{busy === "test" ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : <Send size={14} aria-hidden="true" />} Send a test</button> : null}
        {canToggle ? (
          <Switch className="ui-switch" type="button"  checked={status === "on"} aria-labelledby="background-reminders-label" disabled={busy !== ""} onClick={() => void (status === "on" ? turnOff() : turnOn())}>
            <span className="ui-switch-thumb" />
          </Switch>
        ) : null}
      </div>
    </div>
  );
}
