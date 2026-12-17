"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, MailPlus } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";

export function EmailChangeForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true);
    setMessage("");
    setError("");
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/account/email-change/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), currentPassword: form.get("currentPassword") }),
      });
      const result: { message?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not request an email change.");
      const confirmation = result.message ?? "Check the new email address for a verification link.";
      setMessage(confirmation);
      showToast("Verification link sent", "success", { description: confirmation });
      formElement.reset();
    } catch (submitError) {
      const text = submitError instanceof Error ? submitError.message : "Could not request an email change.";
      setError(text);
      showToast(text, "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={(event) => void submit(event)}>
      <div className="settings-form-grid">
        <div className="ui-field">
          <label className="ui-label" htmlFor="new-account-email">New email address</label>
          <input id="new-account-email" className="ui-input" name="email" type="email" autoComplete="email" maxLength={254} required disabled={pending} placeholder="you@example.com" />
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="email-change-password">Current password</label>
          <input id="email-change-password" className="ui-input" name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required disabled={pending} />
        </div>
      </div>
      <p className="ui-hint">Your current email stays active until you confirm the new address from the verification link.</p>
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <div className="settings-form-actions">
        <button className="ui-btn ui-btn-secondary" type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <MailPlus size={15} aria-hidden="true" />} {pending ? "Sending…" : "Send verification link"}
        </button>
      </div>
    </form>
  );
}
