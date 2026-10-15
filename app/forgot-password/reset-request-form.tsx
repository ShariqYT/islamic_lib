"use client";

import Link from "next/link";
import { useState } from "react";

export function ResetRequestForm() {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.get("email") }),
      });
      const result = await response.json() as { message?: string; error?: string };
      setMessage(response.ok
        ? result.message ?? "If an active, verified account matches, a reset link will be sent."
        : result.error ?? "Password reset is temporarily unavailable.");
    } catch {
      setMessage("We couldn’t reach the account service. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form" action={submit}>
      <label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      {message ? <p className="form-message" role="status">{message}</p> : null}
      <button className="button button-dark auth-submit" type="submit" disabled={pending}>
        {pending ? "Sending request…" : "Request reset link"}<span aria-hidden="true">→</span>
      </button>
      <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
    </form>
  );
}
