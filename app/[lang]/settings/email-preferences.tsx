"use client";
import { Switch } from "@/app/ui/toggle";


import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";

/** Opt-in emails; currently the weekly digest of new releases from followed artists. */
export function EmailPreferences() {
  const [weeklyDigest, setWeeklyDigest] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/account/email-preferences", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error()))
      .then((result: { weeklyDigest?: boolean }) => { if (!cancelled) setWeeklyDigest(result.weeklyDigest === true); })
      .catch(() => { if (!cancelled) setWeeklyDigest(false); });
    return () => { cancelled = true; };
  }, []);

  async function toggle() {
    if (weeklyDigest === null) return;
    const next = !weeklyDigest;
    setSaving(true);
    setWeeklyDigest(next);
    try {
      const response = await fetch("/api/account/email-preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ weeklyDigest: next }) });
      if (!response.ok) throw new Error();
      showToast(next ? "Weekly digest on" : "Weekly digest off", "success", { description: next ? "Every Monday, new releases from artists you follow." : undefined });
    } catch {
      setWeeklyDigest(!next);
      showToast("Couldn't update your email preferences", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="email-preference">
      <span className="email-preference-icon" aria-hidden="true"><Mail size={17} /></span>
      <div className="email-preference-copy" id="weekly-digest-label">
        <strong>Weekly digest</strong>
        <span>Every Monday, an email with new releases from the artists you follow. Nothing is sent in quiet weeks.</span>
      </div>
      <Switch className="ui-switch" type="button"  checked={weeklyDigest === true} aria-labelledby="weekly-digest-label" disabled={weeklyDigest === null || saving} onClick={() => void toggle()}>
        <span className="ui-switch-thumb" />
      </Switch>
    </div>
  );
}
