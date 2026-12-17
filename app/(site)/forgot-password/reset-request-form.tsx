"use client";

import { ArrowRight as UiArrowRight } from "lucide-react";


import Link from "next/link";
import { AuthPending } from "@/app/ui/auth-pending";
import { useState } from "react";
import { ArrowLeft, LoaderCircle, MailCheck } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";

export function ResetRequestForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.get("email") }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Password reset is temporarily unavailable.");
      const confirmation = result.message ?? "If an active, verified account matches, a reset link will be sent.";
      setMessage(confirmation);
      setSent(true);
      showToast("Check your inbox", "success", { description: confirmation });
    } catch (requestError) {
      const text = requestError instanceof Error && requestError.message !== "Failed to fetch"
        ? requestError.message
        : "We couldn’t reach the account service. Please try again.";
      setError(text);
      showToast(text, "error");
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="auth-result" role="status">
        <span className="auth-result-icon" aria-hidden="true"><MailCheck size={26} /></span>
        <h3>Check your inbox</h3>
        <p>{message}</p>
        <button className="ui-btn ui-btn-secondary" type="button" onClick={() => setSent(false)}>Use a different email</button>
        <div className="auth-single-footer"><Link href="/login"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link></div>
      </div>
    );
  }

  return (
    <form className="auth-form" action={submit}>
      <label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" />
      {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
      <button className="button button-dark auth-submit" type="submit" disabled={pending}>
        {pending ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Sending request…</> : <>Request reset link<UiArrowRight size={16} aria-hidden="true" /></>}
      </button>
      <AuthPending pending={pending} message="Sending your reset request…" />
      <div className="auth-single-footer"><Link href="/login"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link></div>
    </form>
  );
}
