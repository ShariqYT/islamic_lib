"use client";

import { signOut } from "next-auth/react";
import { useState, type FormEvent } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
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
    const confirmed = await confirmAction({
      title: "Permanently delete your account?",
      description: "Your private library, playlists, listening history, notifications, and creator profile will be removed. This cannot be undone.",
      confirmLabel: "Delete my account",
      cancelLabel: "Keep my account",
      tone: "danger",
    });
    if (!confirmed) return;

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
        showToast("Account deleted", "warning", { description: "Some private uploaded files could not be removed. Please contact the site administrator.", duration: 9000 });
      } else {
        showToast("Account deleted", "success", { description: "Your account and private data were removed." });
      }
      await signOut({ redirectTo: "/login" });
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Could not delete your account.";
      setError(message);
      showToast(message, "error");
      setPending(false);
    }
  }

  return (
    <form className="settings-form account-deletion-form" onSubmit={(event) => void submit(event)}>
      <div className="settings-form-grid">
        <div className="ui-field">
          <label className="ui-label" htmlFor="delete-current-password">Current password</label>
          <input id="delete-current-password" className="ui-input" name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required value={currentPassword} onChange={(event) => setCurrentPassword(event.currentTarget.value)} />
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="delete-confirmation"><span>Type <code>DELETE</code> to confirm</span></label>
          <input id="delete-confirmation" className="ui-input" name="confirmation" type="text" autoComplete="off" maxLength={6} required value={confirmation} onChange={(event) => setConfirmation(event.currentTarget.value)} placeholder="DELETE" />
        </div>
      </div>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <div className="settings-form-actions">
        <button className="ui-btn ui-btn-danger" type="submit" disabled={pending || confirmation !== "DELETE" || !currentPassword}>
          {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Trash2 size={15} aria-hidden="true" />} {pending ? "Deleting account…" : "Delete my account"}
        </button>
      </div>
    </form>
  );
}
