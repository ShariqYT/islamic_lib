"use client";

import { useState, type FormEvent } from "react";

export function EmailChangeForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/account/email-change/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), currentPassword: form.get("currentPassword") }),
      });
      const result: { message?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not request an email change.");
      setMessage(result.message ?? "Check the new email address for a verification link.");
      event.currentTarget.reset();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not request an email change.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form email-change-form" onSubmit={(event) => void submit(event)}>
      <p>Your current email stays active until you confirm the new address.</p>
      <label htmlFor="new-account-email">New email address</label>
      <input id="new-account-email" name="email" type="email" autoComplete="email" maxLength={254} required disabled={pending} />
      <label htmlFor="email-change-password">Current password</label>
      <input id="email-change-password" name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required disabled={pending} />
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <button className="button button-outline" type="submit" disabled={pending}>{pending ? "Sending…" : "Send verification link"}</button>
    </form>
  );
}
