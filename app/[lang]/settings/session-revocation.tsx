"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";
import { LoaderCircle, LogOut, MonitorSmartphone } from "lucide-react";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { showToast } from "@/app/ui/toast-viewport";

export function SessionRevocation() {
  const [pending, setPending] = useState(false);

  async function revoke() {
    const confirmed = await confirmAction({
      title: "Sign out everywhere?",
      description: "This revokes every active NasheedLibrary session, including this device. You’ll need to sign in again.",
      confirmLabel: "Sign out everywhere",
      tone: "warning",
    });
    if (!confirmed) return;
    setPending(true);
    try {
      const response = await fetch("/api/account/sessions/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not revoke your sessions.");
      showToast("All sessions revoked", "success", { description: "Signing you out on this device…" });
      await signOut({ redirectTo: "/login" });
    } catch (revokeError) {
      showToast(revokeError instanceof Error ? revokeError.message : "Could not revoke your sessions.", "error");
      setPending(false);
    }
  }

  return (
    <div className="settings-row">
      <span className="settings-row-icon" aria-hidden="true"><MonitorSmartphone size={19} /></span>
      <div className="settings-row-copy">
        <strong>Sign out everywhere</strong>
        <span>Revokes all active sessions on every device, including this one.</span>
      </div>
      <button className="ui-btn ui-btn-secondary" type="button" disabled={pending} onClick={() => void revoke()}>
        {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <LogOut size={15} aria-hidden="true" />} {pending ? "Signing out…" : "Revoke sessions"}
      </button>
    </div>
  );
}
