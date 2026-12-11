"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
const tokenKey = "islamiclib-visitor-id";
const choiceKey = "islamiclib-visitor-opt-out";
const changeEvent = "islamiclib-visitor-choice";
let pendingVisit: Promise<Response> | null = null;

function optedOut() { try { return localStorage.getItem(choiceKey) === "1"; } catch { return true; } }
function subscribe(callback: () => void) {
  window.addEventListener(changeEvent, callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener(changeEvent, callback); window.removeEventListener("storage", callback); };
}
function privacySignal() {
  return navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}
function request(method: "POST" | "DELETE", token: string) {
  return fetch("/api/stats/visitor", { method, credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }), keepalive: true });
}
export function VisitorStatsTracker() {
  useEffect(() => {
    if (privacySignal() || optedOut()) return;
    try {
      let token = localStorage.getItem(tokenKey);
      if (!token) { token = crypto.randomUUID(); localStorage.setItem(tokenKey, token); }
      if (!sessionStorage.getItem("islamiclib-visitor-reported")) {
        pendingVisit = request("POST", token);
        void pendingVisit.then(response => { if (response.ok && !optedOut()) sessionStorage.setItem("islamiclib-visitor-reported", "1"); }).catch(() => {});
      }
    } catch { /* Statistics must not interfere with the site. */ }
  }, []);
  return null;
}
export function VisitorPrivacyChoice() {
  const disabled = useSyncExternalStore(subscribe, optedOut, () => true);
  const [message, setMessage] = useState("");
  async function removeRecord() {
    try {
      await pendingVisit?.catch(() => undefined);
      const token = localStorage.getItem(tokenKey);
      if (token) {
        const response = await request("DELETE", token);
        if (!response.ok) throw new Error("Could not remove the recorded browser. Please retry.");
      }
      localStorage.removeItem(tokenKey);
      sessionStorage.removeItem("islamiclib-visitor-reported");
      setMessage("Visitor counting is off and this browser's stored record was removed.");
    } catch { setMessage("Visitor counting is off, but the previous record could not be removed. Please retry."); }
  }
  async function toggle() {
    try {
      setMessage("");
      if (disabled) {
        localStorage.removeItem(choiceKey);
        sessionStorage.removeItem("islamiclib-visitor-reported");
        window.dispatchEvent(new Event(changeEvent));
        window.location.reload();
      } else {
        localStorage.setItem(choiceKey, "1");
        window.dispatchEvent(new Event(changeEvent));
        await removeRecord();
      }
    } catch { setMessage("Could not update the browser preference."); }
  }
  return <div><p>Visitor counting is {disabled ? "off" : "enabled"} in this browser&apos;s site settings. Global Privacy Control and Do Not Track override this setting.</p><button className="ui-btn ui-btn-secondary" type="button" onClick={() => void toggle()}>{disabled ? "Enable visitor counting" : "Turn off visitor counting"}</button>{disabled && <button className="ui-btn ui-btn-secondary" type="button" onClick={() => void removeRecord()}>Remove this browser&apos;s recorded visitor</button>}{message && <p role="status">{message}</p>}</div>;
}
