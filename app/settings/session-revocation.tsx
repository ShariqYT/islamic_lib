"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";

export function SessionRevocation() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function revoke() {
    if (!window.confirm("Sign out of NasheedLibrary on every device, including this one?")) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/account/sessions/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not revoke your sessions.");
      await signOut({ redirectTo: "/login" });
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : "Could not revoke your sessions.");
      setPending(false);
    }
  }

  return (
    <div className="session-revoke-area">
      <div><h3>Sign out everywhere</h3><p>This revokes all active sessions, including this device. You’ll need to sign in again.</p></div>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <button className="button button-outline" type="button" disabled={pending} onClick={() => void revoke()}>{pending ? "Signing out…" : "Revoke all sessions"}</button>
    </div>
  );
}
