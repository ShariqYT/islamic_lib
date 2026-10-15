"use client";

import { signOut } from "next-auth/react";
import { useState, type FormEvent } from "react";
import { showToast } from "@/app/ui/toast-viewport";
import { usePlayerStore } from "@/lib/player/store";

export function AccountDeletion() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation !== "DELETE") {
      setError("Type DELETE exactly to confirm.");
      return;
    }
    if (!window.confirm("Permanently delete this account and its private library data? This cannot be undone.")) return;

    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, confirmation }),
      });
      const result: { deleted?: boolean; cleanupFailures?: number; error?: string } = await response.json();
      if (!response.ok || !result.deleted) throw new Error(result.error ?? "Could not delete your account.");

      usePlayerStore.getState().clearQueue();
      if (result.cleanupFailures) {
        showToast("Your account was deleted, but some private uploaded files could not be removed. Please contact the site administrator.", "error");
      }
      await signOut({ redirectTo: "/login" });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not delete your account.");
      setPending(false);
    }
  }

  return (
    <form className="auth-form account-deletion-form" onSubmit={(event) => void submit(event)}>
      <label htmlFor="delete-current-password">Current password</label>
      <input id="delete-current-password" name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required value={currentPassword} onChange={(event) => setCurrentPassword(event.currentTarget.value)} />
      <label htmlFor="delete-confirmation">Type DELETE to confirm</label>
      <input id="delete-confirmation" name="confirmation" type="text" autoComplete="off" maxLength={6} required value={confirmation} onChange={(event) => setConfirmation(event.currentTarget.value)} />
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <button className="button account-delete-button" type="submit" disabled={pending || confirmation !== "DELETE"}>{pending ? "Deleting account…" : "Delete my account"}</button>
    </form>
  );
}
