"use client";

import Link from "next/link";
import { useState } from "react";

export function ResetForm({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  const [complete, setComplete] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: formData.get("password") }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) {
        setMessage(result.error ?? "The reset link is invalid or expired.");
      } else {
        setComplete(true);
        setMessage(result.message ?? "Password updated. Sign in with your new password.");
      }
    } catch {
      setMessage("We couldn’t reach the account service. Please try again.");
    } finally {
      setPending(false);
    }
  }

  if (!token) return <p className="form-message form-error" role="alert">This reset link is invalid or expired.</p>;

  return (
    <form className="auth-form" action={submit}>
      <label htmlFor="password">New password <span className="field-hint">12 characters or more</span></label>
      <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} disabled={complete} />
      {message ? <p className={`form-message form-${complete ? "success" : "error"}`} role={complete ? "status" : "alert"}>{message}</p> : null}
      {complete ? (
        <Link className="button button-dark auth-submit" href="/login">Go to sign in <span aria-hidden="true">→</span></Link>
      ) : (
        <button className="button button-dark auth-submit" type="submit" disabled={pending}>
          {pending ? "Updating password…" : "Set new password"}<span aria-hidden="true">→</span>
        </button>
      )}
    </form>
  );
}
